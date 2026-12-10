import { describe, expect, it } from "vitest";
import { CallingStationSchema } from "../src/device.js";
import { TimeLimitSchema } from "../src/time-limit-schema.js";

describe("TimeLimitSchema", () => {
  it("reads durations of hours and smaller", () => {
    expect(TimeLimitSchema.parse("PT72H").total("minutes")).toBe(4320);
    expect(TimeLimitSchema.parse("PT1H30M").total("minutes")).toBe(90);
  });

  it("refuses what cannot move a moment forward", () => {
    for (const text of ["P3D", "P1M", "PT0S", "-PT1H", "3d", ""]) {
      expect(TimeLimitSchema.safeParse(text).success, text).toBe(false);
    }
  });
});

describe("CallingStationSchema", () => {
  it("reads a MAC address however the access point writes it", () => {
    for (const text of ["AA-BB-CC-00-11-22", "aa:bb:cc:00:11:22", "aabb.cc00.1122", "AABBCC001122"]) {
      expect(CallingStationSchema.parse(text), text).toBe("aabbcc001122");
    }
  });

  it("refuses what is not a MAC address", () => {
    for (const text of ["", "AA-BB-CC-00-11", "AA-BB-CC-00-11-22-33", "phone"]) {
      expect(CallingStationSchema.safeParse(text).success, text).toBe(false);
    }
  });
});
