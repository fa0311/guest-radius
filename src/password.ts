import { randomInt } from "node:crypto";

// Letters and digits a guest can tell apart when typing them on a phone: no 0 O 1 l i.
const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";

export const createPassword = () => Array.from({ length: 12 }, () => alphabet.charAt(randomInt(alphabet.length))).join("");
