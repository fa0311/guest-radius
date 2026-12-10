import { type Account, hasRoomFor, joinedBy } from "./account.js";
import type { createAccountFile } from "./account-file.js";
import { createCredentials } from "./credentials.js";
import type { Device } from "./device.js";

// The accounts, which last until they are revoked.
export const createAccounts = (file: ReturnType<typeof createAccountFile>) => {
  let accounts = file.read();

  const keep = (next: Account[]) => {
    accounts = next;
    file.write(next);
  };

  return {
    issue: (request: Pick<Account, "note" | "deviceLimit">) => {
      const account = { ...createCredentials(), ...request, createdAt: Temporal.Now.instant(), devices: [] };
      keep([...accounts, account]);
      return account;
    },

    list: () => accounts,

    // Answers whether there was such an account.
    revoke: (username: string) => {
      const left = accounts.filter((account) => account.username !== username);
      if (left.length === accounts.length) {
        return false;
      }
      keep(left);
      return true;
    },

    // What the device needs to join with this username, before its password has been checked.
    admission: (username: string, device: Device) => {
      const account = accounts.find((candidate) => candidate.username === username);
      if (account === undefined) {
        return { kind: "unknown" as const };
      }
      if (!hasRoomFor(account, device)) {
        return { kind: "full" as const };
      }
      return { kind: "admitted" as const, password: account.password };
    },

    // Records that the device joined with the right password. Answers whether there was such an account.
    join: (username: string, device: Device) => {
      if (!accounts.some((account) => account.username === username)) {
        return false;
      }
      keep(accounts.map((account) => (account.username === username ? joinedBy(account, device) : account)));
      return true;
    },
  };
};
