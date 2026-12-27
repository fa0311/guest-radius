import { type Account, joinedBy, passwordFor, standingAt } from "./account.js";
import type { createAccountFile } from "./account-file.js";
import type { Device } from "./device.js";
import { createPassword } from "./password.js";

export type AccountsOptions = {
  // How long a pending password waits for a device. Left out, it waits until a device joins with it.
  pendingLifetime?: Temporal.Duration;
  now?: () => Temporal.Instant;
};

// The accounts, which last until they are revoked.
export const createAccounts = (
  file: ReturnType<typeof createAccountFile>,
  { pendingLifetime, now = () => Temporal.Now.instant() }: AccountsOptions = {},
) => {
  const accounts = file.read();

  // The file keeps a pending password that waited too long until the next one takes its place, and nothing
  // but `join` sees it there.
  const standing = (account: Account) => standingAt(account, now(), pendingLifetime);

  const keep = (username: string, account: Account) => {
    accounts.set(username, account);
    file.write(accounts);
  };

  return {
    // Gives the username a password for its next device, unless one is still waiting for a device.
    // Answers the account and whether the password is new.
    issue: (username: string, note: string) => {
      const found = accounts.get(username);
      const existing = found === undefined ? undefined : standing(found);
      if (existing?.pending !== undefined) {
        return { account: existing, issued: false };
      }
      const account = {
        note,
        pending: { password: createPassword(), createdAt: now() },
        devices: existing?.devices ?? [],
      };
      keep(username, account);
      return { account, issued: true };
    },

    list: (): ReadonlyMap<string, Account> =>
      new Map([...accounts].map(([username, account]) => [username, standing(account)])),

    // Answers whether there was such an account.
    revoke: (username: string) => {
      const revoked = accounts.delete(username);
      if (revoked) {
        file.write(accounts);
      }
      return revoked;
    },

    // What the device needs to join with this username, before its password has been checked.
    admission: (username: string, device: Device) => {
      const account = accounts.get(username);
      if (account === undefined) {
        return { kind: "unknown" as const };
      }
      const password = passwordFor(standing(account), device);
      return password === undefined ? { kind: "unissued" as const } : { kind: "admitted" as const, password };
    },

    // Records that the device got in with the right password. Answers whether there was such an account,
    // and whether the device is new to it. The device was admitted a moment ago, with a password that
    // waited then: it keeps it even when the lifetime ran out in between.
    join: (username: string, device: Device) => {
      const account = accounts.get(username);
      if (account === undefined) {
        return { kind: "unknown" as const };
      }
      const joined = joinedBy(account, device, now());
      keep(username, joined);
      return { kind: "joined" as const, first: joined.devices.length > account.devices.length };
    },
  };
};
