import { afterEach, expect, it, vi } from "vitest";
import type { Account } from "../src/account.js";
import { createAccounts } from "../src/accounts.js";
import { createApp } from "../src/app.js";
import { DeviceSchema } from "../src/device.js";
import { createInvitations } from "../src/invitation.js";
import { createProfileApp } from "../src/profile-app.js";
import { createProfileLinks } from "../src/profile-links.js";

afterEach(() => {
  vi.useRealTimers();
});

const createMemoryFile = () => {
  let written = new Map<string, Account>();
  return {
    read: () => new Map(written),
    write: (accounts: Map<string, Account>) => {
      written = new Map(accounts);
    },
  };
};

// The API with its invitations, and what the internet reaches of it.
const createApps = (sign?: (profile: string) => Promise<string | Buffer>) => {
  const links = createProfileLinks();
  const accounts = createAccounts(createMemoryFile());
  const invite = createInvitations({
    ssid: "guest",
    domain: "wifi.example.com",
    profileUrl: "https://profiles.example.com",
    links,
    sign,
  });
  return { accounts, api: createApp({ accounts, history: { append: () => {} }, invite }), internet: createProfileApp(links) };
};

const invitationOf = async (api: ReturnType<typeof createApp>, username: string) => {
  const response = await api.request(`/accounts/${username}/invitation`, { method: "POST" });
  expect(response.status).toBe(201);
  return (await response.json()) as { wifi: string; profile: { url: string; expiresAt: string } };
};

it("invites a phone with the pending password, as a Wi-Fi to read and a profile to download", async () => {
  const { accounts, api, internet } = createApps();
  const password = accounts.issue("alice", "1001").account.pending?.password;

  const { wifi, profile } = await invitationOf(api, "alice");
  expect(wifi).toBe(`WIFI:T:WPA2-EAP;S:guest;E:PEAP;PH2:MSCHAPV2;I:alice;P:${password};;`);
  expect(profile.url).toMatch(/^https:\/\/profiles\.example\.com\/profiles\/[\w-]+\.mobileconfig$/);

  const downloaded = await internet.request(new URL(profile.url).pathname);
  expect(downloaded.status).toBe(200);
  expect(downloaded.headers.get("content-type")).toBe("application/x-apple-aspen-config");
  expect(await downloaded.text()).toContain(`<key>UserPassword</key>\n        <string>${password}</string>`);
});

it("serves a signed profile as it was signed", async () => {
  const { accounts, api, internet } = createApps(async () => Buffer.from([0x30, 0x82, 0x00, 0xff]));
  accounts.issue("alice", "1001");

  const { profile } = await invitationOf(api, "alice");
  const downloaded = await internet.request(new URL(profile.url).pathname);
  expect(Buffer.from(await downloaded.arrayBuffer())).toEqual(Buffer.from([0x30, 0x82, 0x00, 0xff]));
});

it("has no invitation without a password that waits for a device", async () => {
  const { accounts, api } = createApps();
  expect((await api.request("/accounts/alice/invitation", { method: "POST" })).status).toBe(404);

  const password = accounts.issue("alice", "1001").account.pending?.password;
  const phone = DeviceSchema.parse("aaaaaaaaaaaa");
  expect(accounts.admission("alice", phone)).toEqual({ kind: "admitted", password });
  accounts.join("alice", phone);
  expect((await api.request("/accounts/alice/invitation", { method: "POST" })).status).toBe(409);
});

it("makes no invitations when it is not told about the Wi-Fi", async () => {
  const accounts = createAccounts(createMemoryFile());
  accounts.issue("alice", "1001");
  const api = createApp({ accounts, history: { append: () => {} } });

  expect((await api.request("/accounts/alice/invitation", { method: "POST" })).status).toBe(404);
});

it("lets the internet reach the profiles for half an hour, and nothing else", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-10T00:00:00Z") });
  const { accounts, api, internet } = createApps();
  accounts.issue("alice", "1001");
  const { profile } = await invitationOf(api, "alice");
  const path = new URL(profile.url).pathname;
  expect(profile.expiresAt).toBe("2026-12-10T00:30:00Z");

  expect((await internet.request("/accounts")).status).toBe(404);
  expect((await internet.request("/profiles/someone-else.mobileconfig")).status).toBe(404);
  expect((await internet.request(path.replace(".mobileconfig", ""))).status).toBe(404);

  vi.advanceTimersByTime(29 * 60 * 1000);
  expect((await internet.request(path)).status).toBe(200);
  vi.advanceTimersByTime(60 * 1000);
  expect((await internet.request(path)).status).toBe(404);
});
