import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Accounting } from "./accounting.js";
import type { Device } from "./device.js";

export type HistoryEvent =
  // The username was given a password for its next device.
  | { event: "issued"; username: string; note: string }
  | { event: "revoked"; username: string }
  // A device got in with the right password. `first` when the device is new to the account.
  | { event: "joined"; username: string; device: Device; first: boolean }
  // An access point reported on the connection of a device.
  | ({ event: "session" } & Accounting);

// Everything that happened to the accounts, one JSON object a line with the moment it happened.
// Nothing is ever taken out, so it still tells whose an account was after the account is gone.
export const createHistoryFile = (path: string) => ({
  append: (event: HistoryEvent) => {
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(path, `${JSON.stringify({ at: Temporal.Now.instant().toString(), ...event })}\n`);
  },
});
