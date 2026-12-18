import { serve } from "@hono/node-server";
import { createAccountFile } from "./account-file.js";
import { createAccounts } from "./accounts.js";
import { createApp } from "./app.js";
import { parseEnv } from "./env.js";
import { createHistoryFile } from "./history-file.js";
import { createInvitations } from "./invitation.js";
import { createProfileApp } from "./profile-app.js";
import { createProfileLinks } from "./profile-links.js";
import { createProfileSigner } from "./profile-signature.js";

const env = parseEnv(process.env);
const links = createProfileLinks();
const invite =
  env.WIFI_SSID === undefined || env.WIFI_DOMAIN === undefined || env.PROFILE_URL === undefined
    ? undefined
    : createInvitations({
        ssid: env.WIFI_SSID,
        domain: env.WIFI_DOMAIN,
        profileUrl: env.PROFILE_URL,
        links,
        sign:
          env.PROFILE_CERTIFICATE === undefined || env.PROFILE_KEY === undefined
            ? undefined
            : createProfileSigner({ certificate: env.PROFILE_CERTIFICATE, key: env.PROFILE_KEY }),
      });
const app = createApp({
  accounts: createAccounts(createAccountFile(env.ACCOUNTS_PATH)),
  history: createHistoryFile(env.HISTORY_PATH),
  invite,
});

serve({ fetch: app.fetch, port: env.PORT }, ({ port }) => {
  console.log(`guest-radius: http://localhost:${port} (accounts: ${env.ACCOUNTS_PATH}, history: ${env.HISTORY_PATH})`);
});

if (invite !== undefined) {
  serve({ fetch: createProfileApp(links).fetch, port: env.PROFILE_PORT }, ({ port }) => {
    console.log(`guest-radius: profiles at http://localhost:${port}, reached as ${env.PROFILE_URL}`);
  });
}
