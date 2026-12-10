import { describe, expect, it } from "vitest";
import { CallingStationSchema } from "../src/device.js";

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
