import { EventEmitter, on } from "node:events";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { AccountSchema, AccountsSchema } from "./account.js";
import { AccountingSchema } from "./accounting.js";
import type { createAccounts } from "./accounts.js";
import { CallingStationSchema } from "./device.js";
import type { createHistory, HistoryRecord } from "./history.js";
import { InstantSchema } from "./instant-schema.js";
import { type createInvitations, InvitationSchema } from "./invitation.js";
import { UsernameSchema } from "./username.js";

const AccountParamSchema = z.object({ username: UsernameSchema });
const IssueSchema = AccountSchema.pick({ note: true });
const RadiusParamSchema = z.object({ username: UsernameSchema, device: CallingStationSchema });
// Temporal throws at what is no moment, which is the mistake of whoever sent it.
const isInstant = (text: string) => {
  try {
    Temporal.Instant.from(text);
    return true;
  } catch {
    return false;
  }
};
const EventsHeaderSchema = z.object({ "last-event-id": z.string().refine(isInstant).pipe(InstantSchema).optional() });

// A connection nothing is said on looks dead to whoever listens, and to what lies in between, so something
// is said this often.
const quietAtMost = 30_000;

export type AppOptions = {
  accounts: ReturnType<typeof createAccounts>;
  history: ReturnType<typeof createHistory>;
  invite: ReturnType<typeof createInvitations>;
};

export const createApp = ({ accounts, history, invite }: AppOptions) => {
  const app = new Hono();

  app.get("/healthz", (c) => c.text("ok"));

  app.get("/accounts", (c) => c.json(z.encode(AccountsSchema, Object.fromEntries(accounts.list()))));

  // 201 when the pending password is new, 200 when it was already waiting for a device.
  app.put("/accounts/:username", zValidator("param", AccountParamSchema), zValidator("json", IssueSchema), (c) => {
    const { username } = c.req.valid("param");
    const { note } = c.req.valid("json");
    const { account, issued } = accounts.issue(username, note);
    if (issued) {
      history.append({ event: "issued", username, note });
    }
    return c.json(z.encode(AccountSchema, account), issued ? 201 : 200);
  });

  app.delete("/accounts/:username", zValidator("param", AccountParamSchema), (c) => {
    const { username } = c.req.valid("param");
    if (!accounts.revoke(username)) {
      return c.text("No such account", 404);
    }
    history.append({ event: "revoked", username });
    return c.body(null, 204);
  });

  // What a phone joins by with the pending password, without the guest typing it. Each asking makes a new link
  // to the profile. 409 when no password waits for a device.
  app.post("/accounts/:username/invitation", zValidator("param", AccountParamSchema), async (c) => {
    const { username } = c.req.valid("param");
    const account = accounts.list().get(username);
    if (account === undefined) {
      return c.text("No such account", 404);
    }
    if (account.pending === undefined) {
      return c.text("The account has no password for a new device", 409);
    }
    return c.json(z.encode(InvitationSchema, await invite(username, account.pending.password)), 201);
  });

  // The history as it is written, as server-sent events: each line is the data of an event, and the moment
  // in it the ID. Whoever comes back with Last-Event-ID first gets what was written since and is still kept.
  app.get("/events", zValidator("header", EventsHeaderSchema), (c) => {
    const since = c.req.valid("header")["last-event-id"];
    return streamSSE(c, async (stream) => {
      // What is written from here on waits in `written` until it is sent. Read and listened to in one go,
      // so no line falls between the two.
      const heard = new EventEmitter<{ record: [HistoryRecord]; gone: [] }>();
      const written = on(heard, "record", { close: ["gone"] });
      const stop = history.listen((record) => heard.emit("record", record));
      const before = since === undefined ? [] : history.after(since);
      const stillHere = setInterval(() => void stream.write(": still here\n\n"), quietAtMost);
      stream.onAbort(() => {
        heard.emit("gone");
      });

      const send = (record: HistoryRecord) => stream.writeSSE({ id: record.at.toString(), data: record.line });
      try {
        for (const record of before) {
          await send(record);
        }
        for await (const [record] of written) {
          await send(record);
        }
      } finally {
        clearInterval(stillHere);
        stop();
      }
    });
  });

  // Asked by FreeRADIUS (rlm_rest) before it checks the password. It reads the answer as attributes,
  // and rejects the device on 404 and 403.
  app.get("/radius/:username/:device", zValidator("param", RadiusParamSchema), (c) => {
    const { username, device } = c.req.valid("param");
    const admission = accounts.admission(username, device);
    switch (admission.kind) {
      case "unknown":
        return c.text("No such account", 404);
      case "unissued":
        return c.text("The account has no password for a new device", 403);
      case "admitted":
        return c.json({ "control:Cleartext-Password": admission.password });
    }
  });

  // Told by FreeRADIUS once the password was right.
  app.post("/radius/:username/:device", zValidator("param", RadiusParamSchema), (c) => {
    const { username, device } = c.req.valid("param");
    const join = accounts.join(username, device);
    if (join.kind === "unknown") {
      return c.text("No such account", 404);
    }
    history.append({ event: "joined", username, device, first: join.first });
    return c.body(null, 204);
  });

  // Passed on by FreeRADIUS from the access points, which tell how the connection of a device is going.
  app.post("/radius/accounting", zValidator("json", AccountingSchema), (c) => {
    history.append({ event: "session", ...c.req.valid("json") });
    return c.body(null, 204);
  });

  return app;
};
