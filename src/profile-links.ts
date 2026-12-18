import { randomBytes } from "node:crypto";

// A profile holds a password, so its link stops working after this long.
const lifetime = Temporal.Duration.from({ minutes: 30 });

// The profiles an iPhone may download, each under a token nobody can guess. They are kept in memory, so they
// are gone after a restart, and a new invitation makes a new one.
export const createProfileLinks = () => {
  const profiles = new Map<string, { profile: string | Buffer; expiresAt: Temporal.Instant }>();

  const dropExpired = () => {
    const now = Temporal.Now.instant();
    for (const [token, { expiresAt }] of profiles) {
      if (Temporal.Instant.compare(now, expiresAt) >= 0) {
        profiles.delete(token);
      }
    }
  };

  return {
    // Answers the token to download the profile with, and when it stops working.
    offer: (profile: string | Buffer) => {
      dropExpired();
      const token = randomBytes(24).toString("base64url");
      const expiresAt = Temporal.Now.instant().add(lifetime);
      profiles.set(token, { profile, expiresAt });
      return { token, expiresAt };
    },
    find: (token: string) => {
      dropExpired();
      return profiles.get(token)?.profile;
    },
  };
};
