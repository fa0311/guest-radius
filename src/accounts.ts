import { type Account, hasRoomFor, isOver, joinedBy, timeLeft } from "./account.js";
import type { createAccountFile } from "./account-file.js";
import { createCredentials } from "./credentials.js";
import type { Device } from "./device.js";

export type AccountsOptions = {
  file: ReturnType<typeof createAccountFile>;
  // How long an account waits for its first device before it is removed.
  unusedLifetime: Temporal.Duration;
};

export const createAccounts = ({ file, unusedLifetime }: AccountsOptions) => {
  let accounts = file.read();

  const keep = (next: Account[]) => {
    accounts = next;
    file.write(next);
  };

  // Every operation starts here, so finished accounts are dropped without a timer.
  const running = () => {
    const now = Temporal.Now.instant();
    const left = accounts.filter((account) => !isOver(account, now, unusedLifetime));
    if (left.length !== accounts.length) {
      keep(left);
    }
    return left;
  };

  return {
    issue: (request: Pick<Account, "note" | "timeLimit" | "deviceLimit">) => {
      const account = { ...createCredentials(), ...request, createdAt: Temporal.Now.instant(), devices: [] };
      keep([...running(), account]);
      return account;
    },

    list: running,

    // Answers whether there was such an account.
    revoke: (username: string) => {
      const before = running();
      const after = before.filter((account) => account.username !== username);
      if (after.length === before.length) {
        return false;
      }
      keep(after);
      return true;
    },

    // What the device needs to join with this username, before its password has been checked.
    admission: (username: string, device: Device) => {
      const account = running().find((candidate) => candidate.username === username);
      if (account === undefined) {
        return { kind: "unknown" as const };
      }
      if (!hasRoomFor(account, device)) {
        return { kind: "full" as const };
      }
      return { kind: "admitted" as const, password: account.password, timeLeft: timeLeft(account, Temporal.Now.instant()) };
    },

    // Records that the device joined with the right password. Answers whether there was such an account.
    join: (username: string, device: Device) => {
      const before = running();
      if (!before.some((account) => account.username === username)) {
        return false;
      }
      const now = Temporal.Now.instant();
      keep(before.map((account) => (account.username === username ? joinedBy(account, device, now) : account)));
      return true;
    },
  };
};
