import { z } from "zod";
import { type Device, DeviceSchema } from "./device.js";
import { InstantSchema } from "./instant-schema.js";

export const AccountSchema = z.strictObject({
  username: z.string().min(1),
  password: z.string().min(1),
  // Whatever the issuer wants to remember the account by, such as who asked for it.
  note: z.string(),
  deviceLimit: z.int().positive(),
  createdAt: InstantSchema,
  devices: z.array(DeviceSchema),
});

export type Account = z.infer<typeof AccountSchema>;

// Whether the device may join: it has joined before, or the account has room for one more.
export const hasRoomFor = (account: Account, device: Device) =>
  account.devices.includes(device) || account.devices.length < account.deviceLimit;

// The account after the device has joined.
export const joinedBy = (account: Account, device: Device) => ({
  ...account,
  devices: account.devices.includes(device) ? account.devices : [...account.devices, device],
});
