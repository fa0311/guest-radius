import type { HistoryEvent } from "./history-file.js";

// What the log of the container says of an event. Nothing of what happens all the time: a device that
// joins again, and the reports of the access points. The history has those.
export const toLogLine = (event: HistoryEvent) => {
  switch (event.event) {
    case "issued":
      return `issued: ${event.username} got a password for a new device (note: ${event.note})`;
    case "joined":
      return event.first ? `joined: ${event.username} with a new device, ${event.device}` : undefined;
    case "revoked":
      return `revoked: ${event.username}`;
    case "session":
      return undefined;
  }
};
