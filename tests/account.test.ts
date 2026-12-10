import { describe, expect, it } from "vitest";
import { type Account, hasRoomFor, joinedBy } from "../src/account.js";
import { DeviceSchema } from "../src/device.js";

const phone = DeviceSchema.parse("aaaaaaaaaaaa");
const laptop = DeviceSchema.parse("bbbbbbbbbbbb");

const unused: Account = {
  username: "guest",
  password: "secret",
  note: "",
  deviceLimit: 1,
  createdAt: Temporal.Instant.from("2026-12-10T00:00:00Z"),
  devices: [],
};

describe("hasRoomFor", () => {
  it("lets devices in up to the limit, and those that joined before", () => {
    const used = joinedBy(unused, phone);
    expect(hasRoomFor(unused, phone)).toBe(true);
    expect(hasRoomFor(used, phone)).toBe(true);
    expect(hasRoomFor(used, laptop)).toBe(false);
    expect(hasRoomFor({ ...used, deviceLimit: 2 }, laptop)).toBe(true);
  });
});

describe("joinedBy", () => {
  it("adds the devices in the order they joined", () => {
    expect(joinedBy(joinedBy({ ...unused, deviceLimit: 2 }, phone), laptop).devices).toEqual([phone, laptop]);
  });

  it("counts a device that joins again once", () => {
    expect(joinedBy(joinedBy(unused, phone), phone).devices).toEqual([phone]);
  });
});
