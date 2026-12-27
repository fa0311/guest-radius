import { z } from "zod";
import { type Device, DeviceSchema } from "./device.js";
import { InstantSchema } from "./instant-schema.js";

// One account per username. Each device that joins has a password of its own.
export const AccountSchema = z.strictObject({
  // Whatever the issuer wants to remember the account by, such as who it belongs to.
  note: z.string(),
  // The password for the next device, until a device joins with it.
  pending: z.strictObject({ password: z.string().min(1), createdAt: InstantSchema }).optional(),
  devices: z.array(
    z.strictObject({
      device: DeviceSchema,
      password: z.string().min(1),
      createdAt: InstantSchema,
      joinedAt: InstantSchema,
    }),
  ),
});

export type Account = z.infer<typeof AccountSchema>;

export const AccountsSchema = z.record(z.string().min(1), AccountSchema);

// The account as it stands at that moment: a pending password no device has joined with for the lifetime
// is no longer there. Without a lifetime it waits for as long as it takes.
export const standingAt = (account: Account, now: Temporal.Instant, lifetime: Temporal.Duration | undefined): Account => {
  const { pending, ...rest } = account;
  return pending === undefined ||
    lifetime === undefined ||
    Temporal.Instant.compare(pending.createdAt.add(lifetime), now) > 0
    ? account
    : rest;
};

// The password the device has to know: its own once it has joined, the pending one before that.
export const passwordFor = (account: Account, device: Device) =>
  account.devices.find((joined) => joined.device === device)?.password ?? account.pending?.password;

// The account after the device got in with the right password: a new device takes the pending password with it.
export const joinedBy = ({ pending, ...account }: Account, device: Device, now: Temporal.Instant) =>
  pending === undefined || account.devices.some((joined) => joined.device === device)
    ? { ...account, pending }
    : { ...account, devices: [...account.devices, { device, ...pending, joinedAt: now }] };
