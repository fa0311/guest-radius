import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  ACCOUNTS_PATH: z.string().default("data/accounts.json"),
  HISTORY_PATH: z.string().default("data/history.jsonl"),
});

export const parseEnv = (env: unknown) => EnvSchema.parse(env);
