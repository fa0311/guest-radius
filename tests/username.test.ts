import { expect, it } from "vitest";
import { UsernameSchema } from "../src/username.js";

it("reads a username the way a phone keyboard leaves it", () => {
  expect(UsernameSchema.parse("Alice_01 ")).toBe("alice_01");
});

it("refuses an empty username", () => {
  expect(UsernameSchema.safeParse("  ").success).toBe(false);
});
