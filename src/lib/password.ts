import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
const SCHEME = "scrypt";

export const MIN_PASSWORD_LENGTH = 8;

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });

/** `scrypt$<salt>$<key>`, both base64url. */
export const hashPassword = async (password: string) => {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${SCHEME}$${salt.toString("base64url")}$${key.toString("base64url")}`;
};

export const verifyPassword = async (
  password: string,
  stored: string | null | undefined,
) => {
  const [scheme, saltPart, keyPart] = (stored ?? "").split("$");
  if (scheme !== SCHEME || !saltPart || !keyPart) return false;
  try {
    const expected = Buffer.from(keyPart, "base64url");
    if (expected.length !== KEY_LENGTH) return false;
    const actual = await derive(password, Buffer.from(saltPart, "base64url"));
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
};

// No 0/o, 1/l/i: the password is read off a screen and typed on a phone.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Three groups of four, e.g. "k7m4-xq9p-t2ra". */
export const generatePassword = () =>
  Array.from({ length: 3 }, () =>
    Array.from(
      { length: 4 },
      () => ALPHABET[randomInt(ALPHABET.length)],
    ).join(""),
  ).join("-");

/** Code a salon owner sends to the Telegram bot to connect their chat. */
export const generateLinkCode = () => randomBytes(18).toString("base64url");
