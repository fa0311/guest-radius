import { z } from "zod";

// A device is known by its MAC address, kept as twelve lowercase hex digits.
export const DeviceSchema = z
  .string()
  .regex(/^[0-9a-f]{12}$/)
  .brand<"Device">();

export type Device = z.infer<typeof DeviceSchema>;

// What an access point sends as Calling-Station-Id: AA-BB-CC-DD-EE-FF, aa:bb:cc:dd:ee:ff and the like.
export const CallingStationSchema = z
  .string()
  .transform((text) => text.replaceAll(/[^0-9a-f]/gi, "").toLowerCase())
  .pipe(DeviceSchema);
