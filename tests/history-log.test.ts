import { expect, it } from "vitest";
import { DeviceSchema } from "../src/device.js";
import { toLogLine } from "../src/history-log.js";

const phone = DeviceSchema.parse("aaaaaaaaaaaa");

it("tells of an account that is issued or revoked, and of a device that is new to it", () => {
  expect(toLogLine({ event: "issued", username: "alice", note: "1001" })).toBe(
    "issued: alice got a password for a new device (note: 1001)",
  );
  expect(toLogLine({ event: "joined", username: "alice", device: phone, first: true })).toBe(
    "joined: alice with a new device, aaaaaaaaaaaa",
  );
  expect(toLogLine({ event: "revoked", username: "alice" })).toBe("revoked: alice");
});

it("says nothing of a device that joins again, nor of the reports of the access points", () => {
  expect(toLogLine({ event: "joined", username: "alice", device: phone, first: false })).toBeUndefined();
  expect(
    toLogLine({
      event: "session",
      status: "Start",
      session: "4D2F1A0B",
      username: "alice",
      device: phone,
      address: undefined,
      seconds: undefined,
      sentBytes: undefined,
      receivedBytes: undefined,
    }),
  ).toBeUndefined();
});
