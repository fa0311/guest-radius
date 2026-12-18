import { randomUUID } from "node:crypto";

const escaped = (value: string) =>
  value.replace(/[&<>]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character] ?? character);

const string = (value: string) => `<string>${escaped(value)}</string>`;

// The configuration profile an iPhone installs to join the Wi-Fi, which it cannot read from a QR code. With
// the profile the iPhone trusts a certificate under `domain` without asking.
// `uuid` names one issue of the profile, and the identifiers stay the same so that installing the profile of
// a username again replaces the one before.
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
}) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
  <key>PayloadIdentifier</key>
  ${string(`${domain}.guest-wifi.${username}`)}
  <key>PayloadUUID</key>
  ${string(uuid())}
  <key>PayloadDisplayName</key>
  ${string(`${ssid} (${username})`)}
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadType</key>
      <string>com.apple.wifi.managed</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>PayloadIdentifier</key>
      ${string(`${domain}.guest-wifi.${username}.wifi`)}
      <key>PayloadUUID</key>
      ${string(uuid())}
      <key>PayloadDisplayName</key>
      ${string(ssid)}
      <key>SSID_STR</key>
      ${string(ssid)}
      <key>HIDDEN_NETWORK</key>
      <false/>
      <key>AutoJoin</key>
      <true/>
      <!-- WPA2 lets an iPhone join WPA3 as well, and WPA3 would keep one before iOS 16 from joining. -->
      <key>EncryptionType</key>
      <string>WPA2</string>
      <key>EAPClientConfiguration</key>
      <dict>
        <!-- 25 is PEAP. -->
        <key>AcceptEAPTypes</key>
        <array>
          <integer>25</integer>
        </array>
        <key>UserName</key>
        ${string(username)}
        <key>UserPassword</key>
        ${string(password)}
        <!-- A certificate is for the domain itself or, with a wildcard, for the names under it. -->
        <key>TLSTrustedServerNames</key>
        <array>
          ${string(domain)}
          ${string(`*.${domain}`)}
        </array>
      </dict>
    </dict>
  </array>
</dict>
</plist>
`;
