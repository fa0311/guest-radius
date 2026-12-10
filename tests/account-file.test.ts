import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { joinedBy } from "../src/account.js";
import { createAccountFile } from "../src/account-file.js";
import { DeviceSchema } from "../src/device.js";

const directory = { path: "" };

beforeEach(() => {
  directory.path = mkdtempSync(join(tmpdir(), "guest-radius-"));
});

afterEach(() => {
  rmSync(directory.path, { recursive: true });
});

it("has no accounts before the first write", () => {
  expect(createAccountFile(join(directory.path, "data", "accounts.json")).read()).toEqual([]);
});

it("reads back the accounts it wrote, moments and durations included", () => {
  const file = createAccountFile(join(directory.path, "data", "accounts.json"));
  const unused = {
    username: "guest",
    password: "secret",
    note: "friend",
    timeLimit: Temporal.Duration.from({ hours: 72 }),
    deviceLimit: 2,
    createdAt: Temporal.Instant.from("2026-12-10T00:00:00.123456789Z"),
    devices: [],
  };
  const used = joinedBy(unused, DeviceSchema.parse("aaaaaaaaaaaa"), Temporal.Instant.from("2026-12-10T00:05:00Z"));

  file.write([unused, used]);
  expect(file.read()).toEqual([unused, used]);
});
