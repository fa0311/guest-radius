import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { z } from "zod";
import { type Account, AccountSchema } from "./account.js";

const AccountsSchema = z.array(AccountSchema);

// The accounts as one JSON file, so that they outlive a restart.
export const createAccountFile = (path: string) => ({
  read: () => (existsSync(path) ? AccountsSchema.parse(JSON.parse(readFileSync(path, "utf8"))) : []),
  // Written beside the file and moved over it, so a crash halfway leaves the old file whole.
  write: (accounts: Account[]) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(`${path}.tmp`, JSON.stringify(z.encode(AccountsSchema, accounts), null, 2));
    renameSync(`${path}.tmp`, path);
  },
});
