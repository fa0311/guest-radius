import { z } from "zod";

// A length of time the way Temporal prints it, in hours and below: PT1H, PT30M.
const LifetimeSchema = z.string().transform((text, context) => {
  try {
    const duration = Temporal.Duration.from(text);
    // Throws at days and above, which have no fixed length.
    Temporal.Instant.fromEpochMilliseconds(0).add(duration);
    if (duration.sign > 0) {
      return duration;
    }
  } catch {
    // Said below.
  }
  context.addIssue({ code: "custom", message: "A length of time such as PT1H" });
  return z.NEVER;
});

const EnvSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(8080),
    ACCOUNTS_PATH: z.string().default("data/accounts.json"),
    // How long a pending password waits for a device. Left out, it waits until a device joins with it.
    PENDING_LIFETIME: LifetimeSchema.optional(),
    WIFI_SSID: z.string().min(1),
    WIFI_DOMAIN: z.string().min(1),
    PROFILE_URL: z.url(),
    PROFILE_PORT: z.coerce.number().int().positive().default(8081),
    // The profiles are signed once both are set.
    PROFILE_CERTIFICATE: z.string().min(1).optional(),
    PROFILE_KEY: z.string().min(1).optional(),
  })
  .refine(
    ({ PROFILE_CERTIFICATE, PROFILE_KEY }) => (PROFILE_CERTIFICATE === undefined) === (PROFILE_KEY === undefined),
    "PROFILE_CERTIFICATE and PROFILE_KEY are set together or not at all",
  );

export const parseEnv = (env: unknown) => EnvSchema.parse(env);
