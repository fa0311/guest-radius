import { afterEach, expect, it, vi } from "vitest";
import type { Account } from "../src/account.js";
import { createAccounts } from "../src/accounts.js";
import { DeviceSchema } from "../src/device.js";

const phone = DeviceSchema.parse("aaaaaaaaaaaa");
const laptop = DeviceSchema.parse("bbbbbbbbbbbb");

// A file that lives in the test, to see what a restart would find.
const createMemoryFile = () => {
  let written = new Map<string, Account>();
  return {
    read: () => new Map(written),
    write: (accounts: Map<string, Account>) => {
      written = new Map(accounts);
    },
  };
};

const hour = Temporal.Duration.from({ hours: 1 });

// Sets the clock, which stands still from then on.
const at = (moment: Temporal.Instant) => {
  vi.useFakeTimers({ now: moment.epochMilliseconds });
  return moment;
};

afterEach(() => {
  vi.useRealTimers();
});

const passwordOf = (accounts: ReturnType<typeof createAccounts>, username: string) => {
  const password = accounts.issue(username, "").account.pending?.password;
  if (password === undefined) {
    throw new Error(`${username} has no pending password`);
  }
  return password;
};

it("gives each username a pending password of its own", () => {
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });
  const alice = accounts.issue("alice", "1001");
  const bob = accounts.issue("bob", "1002");

  expect(alice).toMatchObject({ issued: true, account: { note: "1001", devices: [] } });
  expect(alice.account.pending?.password).not.toBe(bob.account.pending?.password);
  expect([...accounts.list().keys()]).toEqual(["alice", "bob"]);
});

it("shows the pending password again instead of making another", () => {
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });
  const first = accounts.issue("alice", "1001");

  expect(accounts.issue("alice", "1001")).toEqual({ account: first.account, issued: false });
});

it("admits a new device with the pending password, once", () => {
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });
  const password = passwordOf(accounts, "alice");

  expect(accounts.admission("alice", phone)).toEqual({ kind: "admitted", password });
  // Being admitted is not joining: the password may still turn out wrong.
  expect(accounts.admission("alice", laptop)).toEqual({ kind: "admitted", password });

  expect(accounts.join("alice", phone)).toEqual({ kind: "joined", first: true });
  expect(accounts.join("alice", phone)).toEqual({ kind: "joined", first: false });
  expect(accounts.admission("alice", phone)).toEqual({ kind: "admitted", password });
  expect(accounts.admission("alice", laptop)).toEqual({ kind: "unissued" });
});

it("gives the next device a password of its own and keeps the first device on its password", () => {
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });
  const first = passwordOf(accounts, "alice");
  accounts.join("alice", phone);
  const second = passwordOf(accounts, "alice");

  expect(second).not.toBe(first);
  expect(accounts.admission("alice", phone)).toEqual({ kind: "admitted", password: first });
  expect(accounts.admission("alice", laptop)).toEqual({ kind: "admitted", password: second });
});

it("knows nothing of a username without an account", () => {
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });

  expect(accounts.admission("nobody", phone)).toEqual({ kind: "unknown" });
  expect(accounts.join("nobody", phone)).toEqual({ kind: "unknown" });
  expect(accounts.admission("constructor", phone)).toEqual({ kind: "unknown" });
});

it("revokes one account with its devices and says whether it was there", () => {
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });
  passwordOf(accounts, "alice");
  accounts.join("alice", phone);
  passwordOf(accounts, "bob");

  expect(accounts.revoke("alice")).toBe(true);
  expect(accounts.revoke("alice")).toBe(false);
  expect([...accounts.list().keys()]).toEqual(["bob"]);
  expect(accounts.admission("alice", phone)).toEqual({ kind: "unknown" });
});

it("picks up after a restart from what it wrote to the file", () => {
  const file = createMemoryFile();
  const before = createAccounts(file, { pendingLifetime: hour });
  const password = passwordOf(before, "alice");
  before.join("alice", phone);
  passwordOf(before, "bob");
  before.revoke("bob");

  const after = createAccounts(file, { pendingLifetime: hour });
  expect(after.list()).toEqual(before.list());
  expect(after.admission("alice", phone)).toEqual({ kind: "admitted", password });
  expect(after.admission("alice", laptop)).toEqual({ kind: "unissued" });
});

it("forgets a pending password no device joined with for the lifetime", () => {
  const issuedAt = at(Temporal.Instant.from("2026-12-10T00:00:00Z"));
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });
  const first = accounts.issue("alice", "1001");
  accounts.join("alice", phone);
  const second = accounts.issue("alice", "1001");

  at(issuedAt.add({ minutes: 59 }));
  expect(accounts.issue("alice", "1002")).toEqual({ account: second.account, issued: false });

  const reissuedAt = at(issuedAt.add(hour));
  expect(accounts.admission("alice", laptop)).toEqual({ kind: "unissued" });
  expect(accounts.list().get("alice")?.pending).toBeUndefined();
  // The device that joined is still known by its own password.
  expect(accounts.admission("alice", phone)).toEqual({ kind: "admitted", password: first.account.pending?.password });

  const third = accounts.issue("alice", "1002");
  expect(third).toMatchObject({ issued: true, account: { note: "1002", pending: { createdAt: reissuedAt } } });
  expect(third.account.pending?.password).not.toBe(second.account.pending?.password);
  expect(third.account.devices).toHaveLength(1);
  expect(accounts.admission("alice", laptop)).toEqual({ kind: "admitted", password: third.account.pending?.password });
});

it("lets a device that was admitted in time join after the lifetime ran out", () => {
  const issuedAt = at(Temporal.Instant.from("2026-12-10T00:00:00Z"));
  const accounts = createAccounts(createMemoryFile(), { pendingLifetime: hour });
  const password = passwordOf(accounts, "alice");

  at(issuedAt.add({ minutes: 59, seconds: 59 }));
  expect(accounts.admission("alice", phone)).toEqual({ kind: "admitted", password });
  at(issuedAt.add({ hours: 1, seconds: 1 }));
  expect(accounts.join("alice", phone)).toEqual({ kind: "joined", first: true });
  expect(accounts.admission("alice", phone)).toEqual({ kind: "admitted", password });
});
