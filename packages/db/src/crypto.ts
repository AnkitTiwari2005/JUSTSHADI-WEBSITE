import crypto from "node:crypto";

export function generateRandomHex(bytes: number = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

const MIN_SECRET_LENGTH = 32;

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Resolves the HMAC key. In production this FAILS CLOSED: a missing or short secret throws
 * instead of silently falling back to a constant or a hash of DATABASE_URL (which would make
 * every session/OTP hash predictable to anyone who can guess the fallback).
 */
function resolveHmacKey(explicit?: string): string {
  const key = explicit || process.env.OTP_HASH_SECRET || process.env.SESSION_SECRET;
  if (key) {
    if (isProduction() && key.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `Security secret is too short (${key.length} chars). Use at least ${MIN_SECRET_LENGTH} random characters (e.g. 64 hex chars).`
      );
    }
    return key;
  }
  if (!isProduction()) return "justshadi-local-dev-only";
  throw new Error("SESSION_SECRET / OTP_HASH_SECRET is not configured. Refusing to hash with a predictable key in production.");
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

/* ------------------------------------------------------------------------------------------
 * Password hashing (scrypt)
 *
 *  v2 format:  scrypt$v2$<N>$<r>$<p>$<saltHex>$<hashHex>   (N=2^15, r=8, p=1 by default)
 *  legacy:     scrypt$<saltHex>$<hashHex>                    (N=2^14, r=8, p=1) — still verifiable,
 *                                                            flagged by `passwordNeedsRehash` so login
 *                                                            can transparently upgrade it.
 * ---------------------------------------------------------------------------------------- */
const SCRYPT_N = 1 << 15;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 128 * 1024 * 1024;
const LEGACY = { N: 1 << 14, r: 8, p: 1 } as const;

interface ParsedHash {
  N: number;
  r: number;
  p: number;
  salt: string;
  hex: string;
  legacy: boolean;
}

function parseStoredHash(stored: string): ParsedHash | null {
  const parts = stored.split("$");
  if (parts[0] !== "scrypt") return null;
  if (parts.length === 3) {
    const [, salt, hex] = parts;
    if (!salt || !hex) return null;
    return { ...LEGACY, salt, hex, legacy: true };
  }
  if (parts.length === 7 && parts[1] === "v2") {
    const N = Number(parts[2]);
    const r = Number(parts[3]);
    const p = Number(parts[4]);
    const salt = parts[5];
    const hex = parts[6];
    if (!salt || !hex || !Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p)) return null;
    // Defensive bounds so a tampered row cannot request absurd memory/CPU.
    if (N < 1 << 14 || N > 1 << 20 || (N & (N - 1)) !== 0 || r < 1 || r > 16 || p < 1 || p > 4) return null;
    return { N, r, p, salt, hex, legacy: false };
  }
  return null;
}

/**
 * scrypt is deliberately expensive, and it runs on libuv's small thread pool. Without a cap, a flood of logins (even for
 * numbers that do not exist: they still run a full hash to keep timing uniform) queues up unboundedly and pins the CPU.
 * Run at most SCRYPT_MAX_CONCURRENT at once, let a bounded number wait, and refuse the rest immediately.
 */
export class PasswordHashBusyError extends Error {
  constructor() {
    super("Password hashing is saturated; try again shortly.");
    this.name = "PasswordHashBusyError";
  }
}
const SCRYPT_MAX_CONCURRENT = Math.max(1, Number(process.env.SCRYPT_MAX_CONCURRENT) || 4);
const SCRYPT_MAX_QUEUE = Math.max(1, Number(process.env.SCRYPT_MAX_QUEUE) || 256);
let scryptRunning = 0;
const scryptWaiters: Array<() => void> = [];

async function acquireScryptSlot(): Promise<void> {
  if (scryptRunning < SCRYPT_MAX_CONCURRENT) {
    scryptRunning++;
    return;
  }
  if (scryptWaiters.length >= SCRYPT_MAX_QUEUE) throw new PasswordHashBusyError();
  await new Promise<void>((resolve) => scryptWaiters.push(resolve)); // the slot is handed over by releaseScryptSlot
}

function releaseScryptSlot(): void {
  const next = scryptWaiters.shift();
  if (next) next(); // hand the slot straight to the next waiter (scryptRunning stays the same)
  else scryptRunning--;
}

async function scryptAsync(password: string, salt: string, N: number, r: number, p: number): Promise<Buffer> {
  await acquireScryptSlot();
  try {
    return await new Promise<Buffer>((resolve, reject) => {
      crypto.scrypt(password, salt, SCRYPT_KEYLEN, { N, r, p, maxmem: SCRYPT_MAXMEM }, (err, key) =>
        err ? reject(err) : resolve(key)
      );
    });
  } finally {
    releaseScryptSlot();
  }
}

/** Async hash — preferred in request handlers because it does not block the event loop. */
export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P);
  return `scrypt$v2$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

/** Sync variant kept for the seed script and tests. */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM });
  return `scrypt$v2$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

export async function verifyPasswordAsync(password: string, stored: string): Promise<boolean> {
  const parsed = parseStoredHash(stored);
  if (!parsed) return false;
  const expected = Buffer.from(parsed.hex, "hex");
  const derived = await scryptAsync(password, parsed.salt, parsed.N, parsed.r, parsed.p);
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function verifyPassword(password: string, stored: string): boolean {
  const parsed = parseStoredHash(stored);
  if (!parsed) return false;
  const expected = Buffer.from(parsed.hex, "hex");
  const derived = crypto.scryptSync(password, parsed.salt, SCRYPT_KEYLEN, { N: parsed.N, r: parsed.r, p: parsed.p, maxmem: SCRYPT_MAXMEM });
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/** True when the stored hash uses weaker legacy parameters and should be re-hashed after a successful login. */
export function passwordNeedsRehash(stored: string): boolean {
  const parsed = parseStoredHash(stored);
  if (!parsed) return false;
  return parsed.legacy || parsed.N < SCRYPT_N || parsed.r < SCRYPT_R;
}

let dummyHashPromise: Promise<string> | null = null;
/** Hash used to equalise timing when the account does not exist (prevents user enumeration by response time). */
export function getDummyPasswordHash(): Promise<string> {
  dummyHashPromise ??= hashPasswordAsync(crypto.randomBytes(18).toString("hex"));
  return dummyHashPromise;
}

/* ------------------------------------------------------------------------------------------
 * Field / blob encryption at rest (AES-256-GCM)
 *
 * Payload format: "enc:v1:" + base64( iv(12) | authTag(16) | ciphertext )
 * The key is derived with HKDF-SHA256 from DATA_ENCRYPTION_KEY (preferred) so that rotating the
 * session secret never makes stored documents unreadable. Additional authenticated data (AAD)
 * binds a ciphertext to its record id so blobs cannot be swapped between rows.
 * ---------------------------------------------------------------------------------------- */
export const ENCRYPTED_PREFIX = "enc:v1:";

function resolveDataKey(): Buffer | null {
  const raw = process.env.DATA_ENCRYPTION_KEY || process.env.MEDIA_ENCRYPTION_KEY;
  if (!raw) return null;
  if (raw.length < MIN_SECRET_LENGTH) {
    throw new Error(`DATA_ENCRYPTION_KEY must be at least ${MIN_SECRET_LENGTH} characters (use 64 hex chars).`);
  }
  return Buffer.from(crypto.hkdfSync("sha256", Buffer.from(raw, "utf8"), Buffer.from("justshadi-data-v1"), Buffer.from("media-blobs"), 32));
}

export function isEncryptionConfigured(): boolean {
  try {
    return resolveDataKey() !== null;
  } catch {
    return false;
  }
}

export function isEncryptedPayload(value: string | null | undefined): boolean {
  return typeof value === "string" && value.startsWith(ENCRYPTED_PREFIX);
}

/**
 * Encrypts `plain`. When no key is configured, production throws (fail closed) while development
 * returns the plain text unchanged so local setups keep working.
 */
export function encryptAtRest(plain: string, aad: string = ""): string {
  const key = resolveDataKey();
  if (!key) {
    if (isProduction()) throw new Error("DATA_ENCRYPTION_KEY is not configured; refusing to store sensitive data unencrypted.");
    return plain;
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  if (aad) cipher.setAAD(Buffer.from(aad, "utf8"));
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ENCRYPTED_PREFIX + Buffer.concat([iv, tag, ct]).toString("base64");
}

/** Decrypts payloads produced by `encryptAtRest`; legacy (unprefixed) values are returned unchanged. */
export function decryptAtRest(stored: string, aad: string = ""): string {
  if (!isEncryptedPayload(stored)) return stored;
  const key = resolveDataKey();
  if (!key) throw new Error("DATA_ENCRYPTION_KEY is required to read encrypted data.");
  const buf = Buffer.from(stored.slice(ENCRYPTED_PREFIX.length), "base64");
  if (buf.length < 12 + 16 + 1) throw new Error("Encrypted payload is truncated.");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const ct = buf.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  if (aad) decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}
