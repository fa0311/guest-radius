import { parse } from "plist";
import { expect, it } from "vitest";
import { toProfile } from "../src/profile.js";

const read = (profile: string) => parse(profile);

it("sets up the Wi-Fi with the username and the password, and trusts the certificate of the domain", () => {
  const profile = toProfile({
    ssid: "guest",
    domain: "wifi.example.com",
    username: "alice",
    password: "k7m2xq9dw3pt",
    uuid: () => "00000000-0000-4000-8000-000000000000",
  });

  expect(read(profile)).toEqual({
    PayloadType: "Configuration",
    PayloadVersion: 1,
    PayloadIdentifier: "wifi.example.com.guest-wifi.alice",
    PayloadUUID: "00000000-0000-4000-8000-000000000000",
    PayloadDisplayName: "guest (alice)",
    PayloadContent: [
      {
        PayloadType: "com.apple.wifi.managed",
        PayloadVersion: 1,
        PayloadIdentifier: "wifi.example.com.guest-wifi.alice.wifi",
        PayloadUUID: "00000000-0000-4000-8000-000000000000",
        PayloadDisplayName: "guest",
        SSID_STR: "guest",
        HIDDEN_NETWORK: false,
        AutoJoin: true,
        EncryptionType: "WPA2",
        EAPClientConfiguration: {
          AcceptEAPTypes: [25],
          UserName: "alice",
          UserPassword: "k7m2xq9dw3pt",
          TLSTrustedServerNames: ["wifi.example.com", "*.wifi.example.com"],
        },
      },
    ],
  });
});

it("keeps values that look like XML as the values they are", () => {
  const profile = toProfile({
    ssid: "guest & <friends>",
    domain: "wifi.example.com",
    username: "</string><key>alice",
    password: "]]>&amp;",
  });

  expect(read(profile)).toMatchObject({
    PayloadContent: [
      {
        SSID_STR: "guest & <friends>",
        EAPClientConfiguration: { UserName: "</string><key>alice", UserPassword: "]]>&amp;" },
      },
    ],
  });
});

it("makes no profile of a value XML cannot carry", () => {
  expect(() => toProfile({ ssid: "guest", domain: "wifi.example.com", username: "al\u0000ice", password: "p" })).toThrow();
});
