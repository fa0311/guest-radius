import { Hono } from "hono";
import type { createProfileLinks } from "./profile-links.js";

const extension = ".mobileconfig";

export const toProfilePath = (token: string) => `/profiles/${token}${extension}`;

// What the internet reaches, on a port of its own: the profiles, and nothing of the accounts API.
export const createProfileApp = (links: ReturnType<typeof createProfileLinks>) => {
  const app = new Hono();

  app.get("/profiles/:file", (c) => {
    const file = c.req.param("file");
    const profile = file.endsWith(extension) ? links.find(file.slice(0, -extension.length)) : undefined;
    if (profile === undefined) {
      return c.body(null, 404);
    }
    return c.body(typeof profile === "string" ? profile : new Uint8Array(profile), 200, {
      // Safari offers to install what comes with this type.
      "Content-Type": "application/x-apple-aspen-config",
      "Content-Disposition": 'attachment; filename="wifi.mobileconfig"',
      "Cache-Control": "no-store",
    });
  });

  return app;
};
