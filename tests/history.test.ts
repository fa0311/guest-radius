import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createHistory } from "../src/history.js";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-10T00:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
});

const issued = '{"at":"2026-12-10T00:00:00Z","event":"issued","username":"alice","note":"1001"}';
const revoked = '{"at":"2026-12-10T00:01:00Z","event":"revoked","username":"alice"}';

it("writes a line per event with the moment it happened", () => {
  const written: string[] = [];
  const history = createHistory({ write: (line) => written.push(line) });
  history.append({ event: "issued", username: "alice", note: "1001" });
  vi.advanceTimersByTime(60_000);
  history.append({ event: "revoked", username: "alice" });

  expect(written).toEqual([issued, revoked]);
});

it("tells whoever listens of each line that is written, until they stop", () => {
  const history = createHistory({ write: () => {} });
  const heard: string[] = [];
  const stop = history.listen(({ line }) => heard.push(line));

  history.append({ event: "issued", username: "alice", note: "1001" });
  stop();
  history.append({ event: "revoked", username: "alice" });

  expect(heard).toEqual([issued]);
});

it("answers the lines written after a moment, of the last it keeps", () => {
  const history = createHistory({ write: () => {}, kept: 2 });
  const start = Temporal.Now.instant();
  expect(history.after(start)).toEqual([]);

  for (const username of ["alice", "bob", "carol"]) {
    vi.advanceTimersByTime(60_000);
    history.append({ event: "revoked", username });
  }

  expect(history.after(start).map(({ line }) => line)).toEqual([
    '{"at":"2026-12-10T00:02:00Z","event":"revoked","username":"bob"}',
    '{"at":"2026-12-10T00:03:00Z","event":"revoked","username":"carol"}',
  ]);
  expect(history.after(start.add({ minutes: 2 })).map(({ at }) => at.toString())).toEqual(["2026-12-10T00:03:00Z"]);
});
