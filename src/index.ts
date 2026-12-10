import { serve } from "@hono/node-server";
import { createAccountFile } from "./account-file.js";
import { createAccounts } from "./accounts.js";
import { createApp } from "./app.js";
import { parseEnv } from "./env.js";

const env = parseEnv(process.env);
const accounts = createAccounts({ file: createAccountFile(env.ACCOUNTS_PATH), unusedLifetime: env.UNUSED_LIFETIME });

serve({ fetch: createApp(accounts).fetch, port: env.PORT }, ({ port }) => {
  console.log(`guest-radius: http://localhost:${port} (accounts: ${env.ACCOUNTS_PATH})`);
});
