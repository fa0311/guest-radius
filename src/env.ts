import { z } from "zod";

// Temporal throws at what is no length of time, and at adding days and above, which have no fixed length.
const isLifetime = (text: string) => {
  try {
    const duration = Temporal.Duration.from(text);
    Temporal.Instant.fromEpochMilliseconds(0).add(duration);
    return duration.sign > 0;
  } catch {
    return false;
  }
};

// A length of time the way Temporal prints it, in hours and below: PT1H, PT30M.
const LifetimeSchema = z
  .string()
  .refine(isLifetime, "A length of time in hours and below, such as PT1H")
  .transform((text) => Temporal.Duration.from(text));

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
