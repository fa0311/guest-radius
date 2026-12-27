import { describe, expect, it } from "vitest";
import { type Account, joinedBy, passwordFor, standingAt } from "../src/account.js";
import { DeviceSchema } from "../src/device.js";

const phone = DeviceSchema.parse("aaaaaaaaaaaa");
const laptop = DeviceSchema.parse("bbbbbbbbbbbb");
const issuedAt = Temporal.Instant.from("2026-12-10T00:00:00Z");
const joinedAt = Temporal.Instant.from("2026-12-10T00:05:00Z");

const waiting: Account = { note: "", pending: { password: "first", createdAt: issuedAt }, devices: [] };
const joined = joinedBy(waiting, phone, joinedAt);

describe("joinedBy", () => {
  it("hands the pending password to the device that joins with it", () => {
    expect(joined).toEqual({
      note: "",
      devices: [{ device: phone, password: "first", createdAt: issuedAt, joinedAt }],
    });
  });

  it("leaves the account as it is when the device joins again", () => {
    const again = { ...joined, pending: { password: "second", createdAt: joinedAt } };
    expect(joinedBy(again, phone, joinedAt.add({ hours: 1 }))).toEqual(again);
  });

  it("keeps the devices that joined before", () => {
    const next = joinedBy({ ...joined, pending: { password: "second", createdAt: joinedAt } }, laptop, joinedAt);
    expect(next.devices.map(({ device, password }) => [device, password])).toEqual([
      [phone, "first"],
      [laptop, "second"],
    ]);
    expect(next.pending).toBeUndefined();
  });
});

describe("passwordFor", () => {
  it("is the pending password for a device that has not joined", () => {
    expect(passwordFor(waiting, phone)).toBe("first");
  });

  it("stays the password the device joined with, whatever is pending", () => {
    expect(passwordFor({ ...joined, pending: { password: "second", createdAt: joinedAt } }, phone)).toBe("first");
  });

  it("is missing for a new device once the pending password is taken", () => {
    expect(passwordFor(joined, laptop)).toBeUndefined();
  });
});

describe("standingAt", () => {
  const hour = Temporal.Duration.from({ hours: 1 });

  it("keeps a pending password that has waited for less than the lifetime", () => {
    expect(standingAt(waiting, issuedAt.add({ minutes: 59 }), hour)).toEqual(waiting);
  });

  it("drops a pending password once it has waited for the lifetime", () => {
    expect(standingAt(waiting, issuedAt.add(hour), hour)).toEqual({ note: "", devices: [] });
  });

  it("keeps the devices that joined, however long ago", () => {
    const again = { ...joined, pending: { password: "second", createdAt: joinedAt } };
    expect(standingAt(again, joinedAt.add({ hours: 48 }), hour)).toEqual(joined);
  });

  it("lets a pending password wait for ever without a lifetime", () => {
    expect(standingAt(waiting, issuedAt.add({ hours: 8760 }), undefined)).toEqual(waiting);
  });
});
