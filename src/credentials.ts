import { randomInt } from "node:crypto";

// Letters and digits a guest can tell apart when typing them on a phone: no 0 O 1 l i.
const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";

const randomText = (length: number) => Array.from({ length }, () => alphabet.charAt(randomInt(alphabet.length))).join("");

export const createCredentials = () => ({ username: randomText(8), password: randomText(12) });
