import { expect, it } from "vitest";
import { toProfile } from "../src/profile.js";

const profile = toProfile({
  ssid: "guest & <friends>",
  domain: "wifi.example.com",
  username: "alice",
  password: "correct<horse>&battery",
  uuid: () => "00000000-0000-4000-8000-000000000000",
});

it("carries the Wi-Fi, the username and the password", () => {
  expect(profile).toContain("<key>SSID_STR</key>\n      <string>guest &amp; &lt;friends&gt;</string>");
  expect(profile).toContain("<key>UserName</key>\n        <string>alice</string>");
  expect(profile).toContain("<key>UserPassword</key>\n        <string>correct&lt;horse&gt;&amp;battery</string>");
});

it("trusts the certificate of the domain and of the names under it", () => {
  expect(profile).toContain("<string>wifi.example.com</string>\n          <string>*.wifi.example.com</string>");
});

it("keeps its identifier for a username, so that a new profile replaces the one before", () => {
  expect(profile).toContain("<string>wifi.example.com.guest-wifi.alice</string>");
});
