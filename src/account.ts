import { z } from "zod";
import { type Device, DeviceSchema } from "./device.js";
import { InstantSchema } from "./instant-schema.js";
import { TimeLimitSchema } from "./time-limit-schema.js";

export const AccountSchema = z.strictObject({
  username: z.string().min(1),
  password: z.string().min(1),
  // Whatever the issuer wants to remember the account by, such as who asked for it.
  note: z.string(),
  timeLimit: TimeLimitSchema,
  deviceLimit: z.int().positive(),
  createdAt: InstantSchema,
  // Set when the first device joins, which is when the time limit starts to run.
  expiresAt: InstantSchema.optional(),
  devices: z.array(DeviceSchema),
});

export type Account = z.infer<typeof AccountSchema>;

// Whether the account is finished: its time is up, or nobody joined within `unusedLifetime` of its issue.
export const isOver = (account: Account, now: Temporal.Instant, unusedLifetime: Temporal.Duration) =>
  Temporal.Instant.compare(account.expiresAt ?? account.createdAt.add(unusedLifetime), now) <= 0;

// Whether the device may join: it has joined before, or the account has room for one more.
export const hasRoomFor = (account: Account, device: Device) =>
  account.devices.includes(device) || account.devices.length < account.deviceLimit;

// How long a device that joins now may stay.
export const timeLeft = (account: Account, now: Temporal.Instant) =>
  account.expiresAt === undefined ? account.timeLimit : now.until(account.expiresAt);

// The account after the device has joined.
export const joinedBy = (account: Account, device: Device, now: Temporal.Instant) => ({
  ...account,
  expiresAt: account.expiresAt ?? now.add(account.timeLimit),
  devices: account.devices.includes(device) ? account.devices : [...account.devices, device],
});
