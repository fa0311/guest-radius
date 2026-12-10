import { expect, it } from "vitest";
import type { Account } from "../src/account.js";
import { createAccounts } from "../src/accounts.js";
import { DeviceSchema } from "../src/device.js";

const phone = DeviceSchema.parse("aaaaaaaaaaaa");
const laptop = DeviceSchema.parse("bbbbbbbbbbbb");
const request = { note: "friend", deviceLimit: 1 };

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

it("issues accounts with credentials of their own", () => {
  const accounts = createAccounts(createMemoryFile());
  const first = accounts.issue(request);
  const second = accounts.issue(request);

  expect(first.username).not.toBe(second.username);
  expect(first.password).not.toBe(second.password);
  expect(accounts.list()).toEqual([first, second]);
});

it("admits a device with the password of the account it names", () => {
  const accounts = createAccounts(createMemoryFile());
  const { username, password } = accounts.issue(request);

  expect(accounts.admission(username, phone)).toEqual({ kind: "admitted", password });
  expect(accounts.admission("nobody", phone)).toEqual({ kind: "unknown" });
});

it("keeps an account for the devices that joined it, up to its limit", () => {
  const accounts = createAccounts(createMemoryFile());
  const { username } = accounts.issue(request);

  // Being admitted is not joining: the password may still turn out wrong.
  accounts.admission(username, laptop);
  expect(accounts.join(username, phone)).toBe(true);

  expect(accounts.admission(username, phone).kind).toBe("admitted");
  expect(accounts.admission(username, laptop)).toEqual({ kind: "full" });
  expect(accounts.join("nobody", phone)).toBe(false);
});

it("revokes one account and says whether it was there", () => {
  const accounts = createAccounts(createMemoryFile());
  const revoked = accounts.issue(request);
  const kept = accounts.issue(request);

  expect(accounts.revoke(revoked.username)).toBe(true);
  expect(accounts.revoke(revoked.username)).toBe(false);
  expect(accounts.list()).toEqual([kept]);
  expect(accounts.admission(revoked.username, phone)).toEqual({ kind: "unknown" });
});

it("picks up after a restart from what it wrote to the file", () => {
  const file = createMemoryFile();
  const before = createAccounts(file);
  const { username } = before.issue(request);
  before.join(username, phone);
  before.revoke(before.issue(request).username);

  const after = createAccounts(file);
  expect(after.list()).toEqual(before.list());
  expect(after.admission(username, laptop)).toEqual({ kind: "full" });
});
