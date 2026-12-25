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

// A line of the history as it is written, and the moment in it.
export type HistoryRecord = { at: Temporal.Instant; line: string };

// Everything that happens to the accounts, one JSON object a line with the moment it happened. The lines
// go to `write`, and to whoever listens. Only the last `kept` stay here, for a listener that was away.
export const createHistory = ({ write, kept = 1000 }: { write: (line: string) => void; kept?: number }) => {
  const recent: HistoryRecord[] = [];
  const listeners = new Set<(record: HistoryRecord) => void>();

  return {
    append: (event: HistoryEvent) => {
      const at = Temporal.Now.instant();
      const record = { at, line: JSON.stringify({ at: at.toString(), ...event }) };
      recent.push(record);
      if (recent.length > kept) {
        recent.shift();
      }
      write(record.line);
      for (const listener of listeners) {
        listener(record);
      }
    },

    // The lines written after that moment that are still kept, the earliest first.
    after: (since: Temporal.Instant) => recent.filter(({ at }) => Temporal.Instant.compare(at, since) > 0),

    // Answers how to stop listening.
    listen: (listener: (record: HistoryRecord) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
