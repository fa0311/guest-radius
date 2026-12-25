import { serve } from "@hono/node-server";
import { createAccountFile } from "./account-file.js";
import { createAccounts } from "./accounts.js";
import { createApp } from "./app.js";
import { parseEnv } from "./env.js";
import { createHistoryFile } from "./history-file.js";
import { toLogLine } from "./history-log.js";
import { createInvitations } from "./invitation.js";
import { createProfileApp } from "./profile-app.js";
import { createProfileLinks } from "./profile-links.js";
import { createProfileSigner } from "./profile-signature.js";

const env = parseEnv(process.env);
const links = createProfileLinks();
const historyFile = createHistoryFile(env.HISTORY_PATH);
const app = createApp({
  accounts: createAccounts(createAccountFile(env.ACCOUNTS_PATH)),
  history: {
    append: (event) => {
      historyFile.append(event);
      const line = toLogLine(event);
      if (line !== undefined) {
        console.log(line);
      }
    },
  },
  invite: createInvitations({
    ssid: env.WIFI_SSID,
    domain: env.WIFI_DOMAIN,
    profileUrl: env.PROFILE_URL,
    links,
    sign:
      env.PROFILE_CERTIFICATE === undefined || env.PROFILE_KEY === undefined
        ? undefined
        : createProfileSigner({ certificate: env.PROFILE_CERTIFICATE, key: env.PROFILE_KEY }),
  }),
});

serve({ fetch: app.fetch, port: env.PORT }, ({ port }) => {
  console.log(`guest-radius: http://localhost:${port} (accounts: ${env.ACCOUNTS_PATH}, history: ${env.HISTORY_PATH})`);
});

serve({ fetch: createProfileApp(links).fetch, port: env.PROFILE_PORT }, ({ port }) => {
  console.log(`guest-radius: profiles at http://localhost:${port}, reached as ${env.PROFILE_URL}`);
});
