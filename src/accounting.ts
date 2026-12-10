import { z } from "zod";
import { CallingStationSchema } from "./device.js";
import { UsernameSchema } from "./username.js";

// FreeRADIUS (rlm_rest) sends each attribute of a request as { "type": …, "value": [ … ] }.
const text = z.object({ value: z.tuple([z.string()], z.unknown()) }).transform(({ value }) => value[0]);
const count = z.object({ value: z.tuple([z.number()], z.unknown()) }).transform(({ value }) => value[0]);

// What an access point reports about the connection of a device: that it started, how it is going,
// that it ended. Framed-IP-Address is the address the device has inside the network.
export const AccountingSchema = z
  .object({
    "Acct-Status-Type": text,
    "Acct-Session-Id": text,
    "User-Name": text.pipe(UsernameSchema),
    "Calling-Station-Id": text.pipe(CallingStationSchema),
    "Framed-IP-Address": text.optional(),
    "Acct-Session-Time": count.optional(),
    "Acct-Input-Octets": count.optional(),
    "Acct-Output-Octets": count.optional(),
  })
  .transform((sent) => ({
    status: sent["Acct-Status-Type"],
    session: sent["Acct-Session-Id"],
    username: sent["User-Name"],
    device: sent["Calling-Station-Id"],
    address: sent["Framed-IP-Address"],
    seconds: sent["Acct-Session-Time"],
    // As the access point counts: what the device sent, and what it received.
    sentBytes: sent["Acct-Input-Octets"],
    receivedBytes: sent["Acct-Output-Octets"],
  }));

export type Accounting = z.infer<typeof AccountingSchema>;
