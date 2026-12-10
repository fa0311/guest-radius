import { serve } from "@hono/node-server";
import { createAccountFile } from "./account-file.js";
import { createAccounts } from "./accounts.js";
import { createApp } from "./app.js";
import { parseEnv } from "./env.js";
import { createHistoryFile } from "./history-file.js";

const env = parseEnv(process.env);
const app = createApp({
  accounts: createAccounts(createAccountFile(env.ACCOUNTS_PATH)),
  history: createHistoryFile(env.HISTORY_PATH),
});

serve({ fetch: app.fetch, port: env.PORT }, ({ port }) => {
  console.log(`guest-radius: http://localhost:${port} (accounts: ${env.ACCOUNTS_PATH}, history: ${env.HISTORY_PATH})`);
});
