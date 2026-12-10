import { z } from "zod";

// A moment, written the way Temporal prints it: 2026-12-10T03:00:00Z.
export const InstantSchema = z.codec(z.string(), z.instanceof(Temporal.Instant), {
  decode: (text) => Temporal.Instant.from(text),
  encode: (instant) => instant.toString(),
});
