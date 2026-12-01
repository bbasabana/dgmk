import "server-only";
import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const N = 2 ** 15, R = 8, P = 1, KEYLEN = 64;
const opts: ScryptOptions = { N, r: R, p: P, maxmem: 64 * 1024 * 1024 };

const derive = (pwd: string, salt: Buffer) =>
  new Promise<Buffer>((res, rej) => scrypt(pwd, salt, KEYLEN, opts, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pwd: string) {
  const salt = randomBytes(16);
  const key = await derive(pwd, salt);
  return `scrypt$${N}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pwd: string, stored: string) {
  const [, , saltB64, keyB64] = stored.split("$");
  const expected = Buffer.from(keyB64, "base64");
  const actual = await derive(pwd, Buffer.from(saltB64, "base64"));
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Verified against when the login is unknown, so timing doesn't reveal which logins exist. */
export const DUMMY_HASH = `scrypt$${N}$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(KEYLEN).toString("base64")}`;
