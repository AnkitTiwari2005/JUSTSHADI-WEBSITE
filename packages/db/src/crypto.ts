import crypto from "node:crypto";

export function generateRandomHex(bytes: number = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

function resolveHmacKey(explicit?: string): string {
  if (explicit) return explicit;
  const envKey = process.env.OTP_HASH_SECRET || process.env.SESSION_SECRET;
  if (envKey) return envKey;
  if (process.env.NODE_ENV !== "production") return "justshadi-local-dev-only";
  // Ephemeral runtime fallback only if build-time import evaluates without env secrets
  return process.env.DATABASE_URL
    ? crypto.createHash("sha256").update(process.env.DATABASE_URL).digest("hex")
    : "justshadi-build-placeholder";
}

export function sha256Hex(value: string, secret?: string): string {
  return crypto.createHmac("sha256", resolveHmacKey(secret)).update(value).digest("hex");
}

export function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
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
