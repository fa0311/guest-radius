import { randomUUID } from "node:crypto";
import { build } from "plist";

// The configuration profile an iPhone installs to join the Wi-Fi, which it cannot read from a QR code. With
// the profile the iPhone trusts a certificate under `domain` without asking.
// `uuid` names one issue of the profile, and the identifiers stay the same so that installing the profile of
// a username again replaces the one before.
// Throws when a value holds a character XML cannot carry, such as a control character.
export const toProfile = ({
  ssid,
  domain,
  username,
  password,
  uuid = randomUUID,
}: {
  ssid: string;
  domain: string;
  username: string;
  password: string;
  uuid?: () => string;
}) =>
  build({
    PayloadType: "Configuration",
    PayloadVersion: 1,
    PayloadIdentifier: `${domain}.guest-wifi.${username}`,
    PayloadUUID: uuid(),
    PayloadDisplayName: `${ssid} (${username})`,
    PayloadContent: [
      {
        PayloadType: "com.apple.wifi.managed",
        PayloadVersion: 1,
        PayloadIdentifier: `${domain}.guest-wifi.${username}.wifi`,
        PayloadUUID: uuid(),
        PayloadDisplayName: ssid,
        SSID_STR: ssid,
        HIDDEN_NETWORK: false,
        AutoJoin: true,
        // WPA2 lets an iPhone join WPA3 as well, and WPA3 would keep one before iOS 16 from joining.
        EncryptionType: "WPA2",
        EAPClientConfiguration: {
          // 25 is PEAP.
          AcceptEAPTypes: [25],
          UserName: username,
          UserPassword: password,
          // A certificate is for the domain itself or, with a wildcard, for the names under it.
          TLSTrustedServerNames: [domain, `*.${domain}`],
        },
      },
    ],
  });
