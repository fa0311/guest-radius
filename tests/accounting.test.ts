import { expect, it } from "vitest";
import { AccountingSchema } from "../src/accounting.js";

const sent = {
  "Acct-Status-Type": { type: "integer", value: ["Interim-Update"] },
  "Acct-Session-Id": { type: "string", value: ["4D2F1A0B"] },
  "User-Name": { type: "string", value: ["Alice"] },
  "Calling-Station-Id": { type: "string", value: ["AA-BB-CC-00-11-22"] },
  "NAS-Identifier": { type: "string", value: ["ap"] },
};

it("reads what an access point reports about a connection", () => {
  expect(
    AccountingSchema.parse({
      ...sent,
      "Framed-IP-Address": { type: "ipaddr", value: ["192.168.3.20"] },
      "Acct-Session-Time": { type: "integer", value: [600] },
      "Acct-Input-Octets": { type: "integer", value: [1000] },
      "Acct-Output-Octets": { type: "integer", value: [5000] },
    }),
  ).toEqual({
    status: "Interim-Update",
    session: "4D2F1A0B",
    username: "alice",
    device: "aabbcc001122",
    address: "192.168.3.20",
    seconds: 600,
    sentBytes: 1000,
    receivedBytes: 5000,
  });
});

it("does without what a connection that just started has not got yet", () => {
  expect(AccountingSchema.parse(sent)).toMatchObject({ username: "alice", address: undefined, seconds: undefined });
});

it("refuses a report that does not say whose connection it is", () => {
  const { "User-Name": _, ...anonymous } = sent;
  expect(AccountingSchema.safeParse(anonymous).success).toBe(false);
});
