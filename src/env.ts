import { z } from "zod";
import { TimeLimitSchema } from "./time-limit-schema.js";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  ACCOUNTS_PATH: z.string().default("data/accounts.json"),
  UNUSED_LIFETIME: TimeLimitSchema.default(Temporal.Duration.from({ minutes: 30 })),
});

export const parseEnv = (env: unknown) => EnvSchema.parse(env);
