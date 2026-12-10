import { describe, expect, it } from "vitest";
import { type Account, hasRoomFor, isOver, joinedBy, timeLeft } from "../src/account.js";
import { DeviceSchema } from "../src/device.js";

const issuedAt = Temporal.Instant.from("2026-12-10T00:00:00Z");
const unusedLifetime = Temporal.Duration.from({ minutes: 30 });
const phone = DeviceSchema.parse("aaaaaaaaaaaa");
const laptop = DeviceSchema.parse("bbbbbbbbbbbb");

const unused: Account = {
  username: "guest",
  password: "secret",
  note: "",
  timeLimit: Temporal.Duration.from({ hours: 72 }),
  deviceLimit: 1,
  createdAt: issuedAt,
  devices: [],
};
const after = (duration: Temporal.DurationLike) => issuedAt.add(duration);

describe("isOver", () => {
  it("gives an unused account until its unused lifetime has passed", () => {
    expect(isOver(unused, after({ minutes: 29, seconds: 59 }), unusedLifetime)).toBe(false);
    expect(isOver(unused, after({ minutes: 30 }), unusedLifetime)).toBe(true);
  });

  it("gives a used account until its time is up, whatever the unused lifetime", () => {
    const used = joinedBy(unused, phone, after({ minutes: 10 }));
    expect(isOver(used, after({ hours: 72, minutes: 9 }), unusedLifetime)).toBe(false);
    expect(isOver(used, after({ hours: 72, minutes: 10 }), unusedLifetime)).toBe(true);
  });
});

describe("hasRoomFor", () => {
  it("lets devices in up to the limit, and those that joined before", () => {
    const used = joinedBy(unused, phone, issuedAt);
    expect(hasRoomFor(unused, phone)).toBe(true);
    expect(hasRoomFor(used, phone)).toBe(true);
    expect(hasRoomFor(used, laptop)).toBe(false);
    expect(hasRoomFor({ ...used, deviceLimit: 2 }, laptop)).toBe(true);
  });
});

describe("timeLeft", () => {
  it("is the whole time limit until a device joins, and runs down from then on", () => {
    const used = joinedBy(unused, phone, after({ minutes: 10 }));
    expect(timeLeft(unused, after({ minutes: 20 })).total("hours")).toBe(72);
    expect(timeLeft(used, after({ hours: 1, minutes: 10 })).total("hours")).toBe(71);
  });
});

describe("joinedBy", () => {
  it("starts the time limit at the first join only", () => {
    const first = joinedBy(unused, phone, after({ minutes: 10 }));
    const second = joinedBy({ ...first, deviceLimit: 2 }, laptop, after({ hours: 5 }));
    expect(second.expiresAt).toEqual(after({ hours: 72, minutes: 10 }));
    expect(second.devices).toEqual([phone, laptop]);
  });

  it("counts a device that joins again once", () => {
    const again = joinedBy(joinedBy(unused, phone, issuedAt), phone, after({ hours: 1 }));
    expect(again.devices).toEqual([phone]);
  });
});
