import { z } from "zod";
import { InstantSchema } from "./instant-schema.js";
import { toProfile } from "./profile.js";
import { toProfilePath } from "./profile-app.js";
import type { createProfileLinks } from "./profile-links.js";
import { toWifiUri } from "./wifi-uri.js";

// What a phone joins the Wi-Fi by without the guest typing anything.
export const InvitationSchema = z.strictObject({
  // For a QR code. An Android phone reads the Wi-Fi from it, with the username and the password.
  wifi: z.string(),
  // An iPhone reads no such QR code, and installs the profile at this link instead.
  profile: z.strictObject({ url: z.url(), expiresAt: InstantSchema }),
});

export type InvitationOptions = {
  ssid: string;
  // The name on the certificate of FreeRADIUS.
  domain: string;
  // Where the internet reaches the profiles.
  profileUrl: string;
  links: ReturnType<typeof createProfileLinks>;
  // Left out when there is no certificate to sign the profiles with.
  sign?: (profile: string) => Promise<string | Buffer>;
};

export const createInvitations =
  ({ ssid, domain, profileUrl, links, sign = async (profile) => profile }: InvitationOptions) =>
  async (username: string, password: string): Promise<z.infer<typeof InvitationSchema>> => {
    const { token, expiresAt } = links.offer(await sign(toProfile({ ssid, domain, username, password })));
    return {
      wifi: toWifiUri({ ssid, username, password }),
      profile: { url: new URL(toProfilePath(token), profileUrl).href, expiresAt },
    };
  };
