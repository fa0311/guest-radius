import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { AccountSchema, AccountsSchema } from "./account.js";
import { AccountingSchema } from "./accounting.js";
import type { createAccounts } from "./accounts.js";
import { CallingStationSchema } from "./device.js";
import type { createHistoryFile } from "./history-file.js";
import { type createInvitations, InvitationSchema } from "./invitation.js";
import { UsernameSchema } from "./username.js";

const AccountParamSchema = z.object({ username: UsernameSchema });
const IssueSchema = AccountSchema.pick({ note: true });
const RadiusParamSchema = z.object({ username: UsernameSchema, device: CallingStationSchema });

export type AppOptions = {
  accounts: ReturnType<typeof createAccounts>;
  history: Pick<ReturnType<typeof createHistoryFile>, "append">;
  // Left out when the API is not told about the Wi-Fi, and then it makes no invitations.
  invite?: ReturnType<typeof createInvitations>;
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
  if (invite !== undefined) {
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
  }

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
    if (!accounts.join(username, device)) {
      return c.text("No such account", 404);
    }
    history.append({ event: "joined", username, device });
    return c.body(null, 204);
  });

  // Passed on by FreeRADIUS from the access points, which tell how the connection of a device is going.
  app.post("/radius/accounting", zValidator("json", AccountingSchema), (c) => {
    history.append({ event: "session", ...c.req.valid("json") });
    return c.body(null, 204);
  });

  return app;
};
