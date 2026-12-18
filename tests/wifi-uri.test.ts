import { expect, it } from "vitest";
import { toWifiUri } from "../src/wifi-uri.js";

it("describes a Wi-Fi that asks for a username and a password", () => {
  expect(toWifiUri({ ssid: "guest", username: "alice", password: "k7m2xq9dw3pt" })).toBe(
    "WIFI:T:WPA2-EAP;S:guest;E:PEAP;PH2:MSCHAPV2;I:alice;P:k7m2xq9dw3pt;;",
  );
});

it("escapes the characters that would end a value", () => {
  expect(toWifiUri({ ssid: 'my;"wifi"', username: "a:b,c", password: "back\\slash" })).toBe(
    'WIFI:T:WPA2-EAP;S:my\\;\\"wifi\\";E:PEAP;PH2:MSCHAPV2;I:a\\:b\\,c;P:back\\\\slash;;',
  );
});
