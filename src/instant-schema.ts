import { z } from "zod";

// A moment, written the way Temporal prints it: 2026-12-10T03:00:00Z.
export const InstantSchema = z.codec(z.string(), z.instanceof(Temporal.Instant), {
  decode: (text, ctx) => {
    try {
      return Temporal.Instant.from(text);
    } catch {
      ctx.issues.push({ code: "custom", input: text, message: "Not a moment such as 2026-12-10T03:00:00Z" });
      return z.NEVER;
    }
  },
  encode: (instant) => instant.toString(),
});
