import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Account } from "../src/account.js";
import { createAccounts } from "../src/accounts.js";
import { DeviceSchema } from "../src/device.js";

const phone = DeviceSchema.parse("aaaaaaaaaaaa");
const laptop = DeviceSchema.parse("bbbbbbbbbbbb");
const request = { note: "friend", timeLimit: Temporal.Duration.from({ hours: 1 }), deviceLimit: 1 };

// A file that lives in the test, to see what a restart would find.
const createMemoryFile = () => {
  let written: Account[] = [];
  return {
    read: () => written,
    write: (accounts: Account[]) => {
      written = accounts;
    },
  };
};

const createTestAccounts = (file = createMemoryFile()) =>
  createAccounts({ file, unusedLifetime: Temporal.Duration.from({ minutes: 30 }) });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("issues accounts with credentials of their own", () => {
  const accounts = createTestAccounts();
  const first = accounts.issue(request);
  const second = accounts.issue(request);

  expect(first.username).not.toBe(second.username);
  expect(first.password).not.toBe(second.password);
  expect(accounts.list()).toEqual([first, second]);
});

it("admits a device with the password and the whole time limit before anyone joined", () => {
  const accounts = createTestAccounts();
  const { username, password } = accounts.issue(request);

  expect(accounts.admission(username, phone)).toEqual({ kind: "admitted", password, timeLeft: request.timeLimit });
  expect(accounts.admission("nobody", phone)).toEqual({ kind: "unknown" });
});

it("keeps an account for the devices that joined it, up to its limit", () => {
  const accounts = createTestAccounts();
  const { username } = accounts.issue(request);

  // Being admitted is not joining: the password may still turn out wrong.
  accounts.admission(username, laptop);
  expect(accounts.join(username, phone)).toBe(true);

  expect(accounts.admission(username, phone).kind).toBe("admitted");
  expect(accounts.admission(username, laptop)).toEqual({ kind: "full" });
});

it("runs the time limit from the first join and then forgets the account", () => {
  const accounts = createTestAccounts();
  const { username } = accounts.issue(request);

  vi.advanceTimersByTime(20 * 60_000);
  accounts.join(username, phone);
  vi.advanceTimersByTime(45 * 60_000);
  expect(accounts.admission(username, phone)).toMatchObject({ timeLeft: Temporal.Duration.from({ minutes: 15 }) });

  vi.advanceTimersByTime(15 * 60_000);
  expect(accounts.admission(username, phone)).toEqual({ kind: "unknown" });
  expect(accounts.join(username, phone)).toBe(false);
  expect(accounts.list()).toEqual([]);
});

it("forgets an account nobody joined within the unused lifetime", () => {
  const accounts = createTestAccounts();
  accounts.issue(request);

  vi.advanceTimersByTime(30 * 60_000);
  expect(accounts.list()).toEqual([]);
});

it("revokes one account and says whether it was there", () => {
  const accounts = createTestAccounts();
  const revoked = accounts.issue(request);
  const kept = accounts.issue(request);

  expect(accounts.revoke(revoked.username)).toBe(true);
  expect(accounts.revoke(revoked.username)).toBe(false);
  expect(accounts.list()).toEqual([kept]);
});

it("picks up after a restart from what it wrote to the file", () => {
  const file = createMemoryFile();
  const before = createTestAccounts(file);
  const { username } = before.issue(request);
  before.join(username, phone);
  before.revoke(before.issue(request).username);

  const after = createTestAccounts(file);
  expect(after.list()).toEqual(before.list());
  expect(after.admission(username, laptop)).toEqual({ kind: "full" });
});
