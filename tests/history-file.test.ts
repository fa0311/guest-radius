import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createHistoryFile } from "../src/history-file.js";

const directory = { path: "" };

beforeEach(() => {
  directory.path = mkdtempSync(join(tmpdir(), "guest-radius-"));
  vi.useFakeTimers({ now: new Date("2026-12-10T00:00:00Z") });
});

afterEach(() => {
  vi.useRealTimers();
  rmSync(directory.path, { recursive: true });
});

it("adds a line per event with the moment it happened, and keeps the earlier lines", () => {
  const path = join(directory.path, "data", "history.jsonl");
  createHistoryFile(path).append({ event: "issued", username: "alice", note: "1001" });
  vi.advanceTimersByTime(60_000);
  createHistoryFile(path).append({ event: "revoked", username: "alice" });

  expect(readFileSync(path, "utf8")).toBe(
    [
      '{"at":"2026-12-10T00:00:00Z","event":"issued","username":"alice","note":"1001"}',
      '{"at":"2026-12-10T00:01:00Z","event":"revoked","username":"alice"}',
      "",
    ].join("\n"),
  );
});
