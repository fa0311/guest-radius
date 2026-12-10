import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Account } from "../src/account.js";
import { createAccountFile } from "../src/account-file.js";
import { DeviceSchema } from "../src/device.js";

const directory = { path: "" };

beforeEach(() => {
  directory.path = mkdtempSync(join(tmpdir(), "guest-radius-"));
});

afterEach(() => {
  rmSync(directory.path, { recursive: true });
});

const accounts = new Map<string, Account>([
  [
    "alice",
    {
      note: "1001",
      pending: { password: "second", createdAt: Temporal.Instant.from("2026-12-11T09:00:00Z") },
      devices: [
        {
          device: DeviceSchema.parse("aaaaaaaaaaaa"),
          password: "first",
          createdAt: Temporal.Instant.from("2026-12-10T00:00:00.123456789Z"),
          joinedAt: Temporal.Instant.from("2026-12-10T00:05:00Z"),
        },
      ],
    },
  ],
  ["bob", { note: "1002", devices: [] }],
]);

it("has no accounts before the first write", () => {
  expect(createAccountFile(join(directory.path, "data", "accounts.json")).read()).toEqual(new Map());
});

it("reads back the accounts it wrote", () => {
  const file = createAccountFile(join(directory.path, "data", "accounts.json"));
  file.write(accounts);
  expect(file.read()).toEqual(accounts);
});

it("writes the accounts by username", () => {
  const path = join(directory.path, "accounts.json");
  createAccountFile(path).write(accounts);
  expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({
    alice: {
      note: "1001",
      pending: { password: "second", createdAt: "2026-12-11T09:00:00Z" },
      devices: [
        {
          device: "aaaaaaaaaaaa",
          password: "first",
          createdAt: "2026-12-10T00:00:00.123456789Z",
          joinedAt: "2026-12-10T00:05:00Z",
        },
      ],
    },
    bob: { note: "1002", devices: [] },
  });
});
