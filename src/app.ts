import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import { AccountSchema } from "./account.js";
import type { createAccounts } from "./accounts.js";
import { CallingStationSchema } from "./device.js";

const IssueSchema = AccountSchema.pick({ note: true, timeLimit: true, deviceLimit: true });

const RadiusParamSchema = z.object({ username: z.string(), device: CallingStationSchema });

export const createApp = (accounts: ReturnType<typeof createAccounts>) => {
  const app = new Hono();

  app.get("/healthz", (c) => c.text("ok"));

  app.post("/accounts", zValidator("json", IssueSchema), (c) =>
    c.json(z.encode(AccountSchema, accounts.issue(c.req.valid("json"))), 201),
  );

  app.get("/accounts", (c) => c.json(z.encode(z.array(AccountSchema), accounts.list())));

  app.delete("/accounts/:username", (c) =>
    accounts.revoke(c.req.param("username")) ? c.body(null, 204) : c.text("No such account", 404),
  );

  // Asked by FreeRADIUS (rlm_rest) before it checks the password. It reads the answer as attributes,
  // and rejects the device on 404 and 403.
  app.get("/radius/:username/:device", zValidator("param", RadiusParamSchema), (c) => {
    const { username, device } = c.req.valid("param");
    const admission = accounts.admission(username, device);
    switch (admission.kind) {
      case "unknown":
        return c.text("No such account", 404);
      case "full":
        return c.text("The account has no room for another device", 403);
      case "admitted":
        return c.json({
          "control:Cleartext-Password": admission.password,
          "reply:Session-Timeout": Math.floor(admission.timeLeft.total("seconds")),
        });
    }
  });

  // Told by FreeRADIUS once the password was right.
  app.post("/radius/:username/:device", zValidator("param", RadiusParamSchema), (c) => {
    const { username, device } = c.req.valid("param");
    return accounts.join(username, device) ? c.body(null, 204) : c.text("No such account", 404);
  });

  return app;
};
