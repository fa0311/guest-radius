import { z } from "zod";

// A username as a guest types it: a phone likes to capitalise the first letter and to add a space.
export const UsernameSchema = z.string().trim().toLowerCase().min(1);
