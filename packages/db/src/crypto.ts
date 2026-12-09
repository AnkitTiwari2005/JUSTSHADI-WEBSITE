import crypto from "node:crypto";

export function generateRandomHex(bytes: number = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function sha256Hex(value: string, secret: string = process.env.OTP_HASH_SECRET ?? "justshadi-dev-salt"): string {
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hex] = parts;
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}
