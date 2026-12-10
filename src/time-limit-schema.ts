import { z } from "zod";

// How long an account lasts, as an ISO 8601 duration of hours and smaller: PT72H, PT30M.
// A moment cannot be moved by calendar days, so three days are PT72H.
export const TimeLimitSchema = z.codec(z.string(), z.instanceof(Temporal.Duration), {
  decode: (text, ctx) => {
    try {
      const duration = Temporal.Duration.from(text);
      if (duration.sign === 1 && duration.years + duration.months + duration.weeks + duration.days === 0) {
        return duration;
      }
    } catch {
      // Reported below, like a duration that is not a time limit.
    }
    ctx.issues.push({ code: "custom", input: text, message: "Not a duration of hours and smaller such as PT72H" });
    return z.NEVER;
  },
  encode: (duration) => duration.toString(),
});
