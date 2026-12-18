import { z } from "zod";

const EnvSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(8080),
    ACCOUNTS_PATH: z.string().default("data/accounts.json"),
    HISTORY_PATH: z.string().default("data/history.jsonl"),
    // Invitations are made once all three are set.
    WIFI_SSID: z.string().min(1).optional(),
    WIFI_DOMAIN: z.string().min(1).optional(),
    PROFILE_URL: z.url().optional(),
    PROFILE_PORT: z.coerce.number().int().positive().default(8081),
    // The profiles are signed once both are set.
    PROFILE_CERTIFICATE: z.string().min(1).optional(),
    PROFILE_KEY: z.string().min(1).optional(),
  })
  .refine(
    ({ WIFI_SSID, WIFI_DOMAIN, PROFILE_URL }) =>
      new Set([WIFI_SSID, WIFI_DOMAIN, PROFILE_URL].map((value) => value === undefined)).size === 1,
    "WIFI_SSID, WIFI_DOMAIN and PROFILE_URL are set together or not at all",
  )
  .refine(
    ({ PROFILE_CERTIFICATE, PROFILE_KEY }) => (PROFILE_CERTIFICATE === undefined) === (PROFILE_KEY === undefined),
    "PROFILE_CERTIFICATE and PROFILE_KEY are set together or not at all",
  );

export const parseEnv = (env: unknown) => EnvSchema.parse(env);
