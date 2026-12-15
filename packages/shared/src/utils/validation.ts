/**
 * Pure, dependency-free validation helpers shared by the web app, API routes and tests.
 * Keeping these in one place removes the three divergent mobile-number normalisers and
 * the lenient `new Date()` calendar checks that previously let impossible dates through.
 */

/** Earliest / latest calendar year accepted for any user-supplied date. */
export const MIN_CALENDAR_YEAR = 1900;
export const MAX_CALENDAR_YEAR = 2100;

export interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

/**
 * Strictly parses `YYYY-MM-DD`. Unlike `new Date("2000-02-30")` (which silently rolls into March),
 * this returns `null` for any date that does not exist on the Gregorian calendar.
 */
export function parseIsoDate(value: string): IsoDateParts | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR) return null;
  if (month < 1 || month > 12 || day < 1) return null;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
  if (day > dim) return null;
  return { year, month, day };
}

export function isValidIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

/**
 * Normalises an Indian mobile number to its 10 national digits.
 * Accepts `98765 43210`, `+91 98765-43210`, `919876543210`, `09876543210`.
 * A 10-digit number that merely *starts* with 91 (e.g. 9198765432) is left untouched,
 * which the previous `replace(/^\+?91/, "")` implementation corrupted.
 */
export function normalizeIndianMobile(raw: string): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

export function isValidIndianMobile(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeIndianMobile(raw));
}

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "qwerty123",
  "qwertyuiop", "qwerty12", "iloveyou", "welcome1", "welcome123", "admin123", "admin1234",
  "letmein1", "letmein123", "abc12345", "abcd1234", "abcdefgh", "11111111", "12345678",
  "123456789", "1234567890", "987654321", "00000000", "justshadi", "justshadi1", "justshadi123",
  "shaadi123", "shadi1234", "india123", "india@123", "monkey123", "dragon123", "sunshine1",
]);

const SEQUENCES = ["0123456789", "9876543210", "abcdefghijklmnopqrstuvwxyz", "zyxwvutsrqponmlkjihgfedcba", "qwertyuiopasdfghjklzxcvbnm"];

/**
 * Returns a human-readable reason when the password is too weak, or `null` when acceptable.
 * Only apply this when *setting* a password; never when verifying an existing one at login.
 */
export function passwordStrengthIssue(
  password: string,
  context: { mobile?: string; email?: string } = {}
): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password.length > 128) return "Password must be at most 128 characters.";
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return "That password is too common. Please choose a less predictable one.";
  if (/^(.)\1+$/.test(password)) return "Password cannot be a single repeated character.";
  const stripped = lower.replace(/[^a-z0-9]/g, "");
  if (stripped.length >= 8 && SEQUENCES.some((seq) => seq.includes(stripped))) {
    return "Password cannot be a simple sequence like 12345678 or abcdefgh.";
  }
  const classes =
    Number(/[a-z]/.test(password)) +
    Number(/[A-Z]/.test(password)) +
    Number(/\d/.test(password)) +
    Number(/[^A-Za-z0-9]/.test(password));
  if (classes < 2) return "Use a mix of at least two of: lowercase, uppercase, digits, symbols.";
  const mobile = context.mobile ? normalizeIndianMobile(context.mobile) : "";
  if (mobile.length === 10 && password.includes(mobile)) return "Password must not contain your mobile number.";
  const local = context.email?.split("@")[0]?.toLowerCase() ?? "";
  if (local.length >= 4 && lower.includes(local)) return "Password must not contain your email name.";
  return null;
}

/**
 * Returns `input` when it is a safe, same-origin *relative* path; otherwise `fallback`.
 * Rejects protocol-relative (`//x`), backslash tricks (`/\x`, which browsers treat as `//x`),
 * tab/newline/control characters and absolute URLs.
 */
export function safeRedirectPath(input: unknown, fallback: string = "/app"): string {
  if (typeof input !== "string") return fallback;
  if (input.length === 0 || input.length > 512) return fallback;
  if (!input.startsWith("/") || input.startsWith("//")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(input)) return fallback;
  if (/%5c|%0a|%0d|%09/i.test(input)) return fallback;
  try {
    const base = "https://redirect-check.invalid";
    const resolved = new URL(input, base);
    if (resolved.origin !== base) return fallback;
  } catch {
    return fallback;
  }
  return input;
}

/** Escapes a string for safe use inside an HTML text node or quoted attribute. */
export function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Canonical key for comparing gotra names. Members type free text ("Kashyap", "Kashyapa gotra", "KASYAP"), so a plain
 * lower-case comparison missed identical gotras and let same-gotra matches through the exclusion filters.
 * Returns "" for empty / "not specified" values so they never count as a match or as "safe".
 */
const GOTRA_ALIASES: Record<string, string> = {
  kashyapa: "kashyap",
  kasyap: "kashyap",
  kasyapa: "kashyap",
  kashyap: "kashyap",
  bharadwaj: "bhardwaj",
  bharadwaja: "bhardwaj",
  bhardwaja: "bhardwaj",
  bhardwaj: "bhardwaj",
  vatsa: "vats",
  vatsya: "vats",
  vats: "vats",
  gautama: "gautam",
  gotam: "gautam",
  gautam: "gautam",
  vashishtha: "vashishth",
  vasishtha: "vashishth",
  vasishth: "vashishth",
  vashisht: "vashishth",
  vasistha: "vashishth",
  vashishth: "vashishth",
  garga: "garg",
  gargya: "garg",
  garg: "garg",
  kaushika: "kaushik",
  kaushik: "kaushik",
  kausik: "kaushik",
  atreya: "atri",
  atri: "atri",
  mudgala: "mudgal",
  mudgal: "mudgal",
  jaimini: "jaimini",
  jaiminya: "jaimini",
  parashara: "parashar",
  parasar: "parashar",
  parashar: "parashar",
  shandilya: "shandilya",
  sandilya: "shandilya",
  shaandilya: "shandilya",
  kaundinya: "kaundinya",
  kaudinya: "kaundinya",
};

export function normalizeGotra(raw: string | null | undefined): string {
  const base = (raw ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\bgotra\b|\bgotram\b|\bgot\b/g, " ")
    .replace(/[^a-z]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (!base || base === "not specified" || base === "none" || base === "unknown" || base === "na" || base === "n a" || base === "signed in members") {
    return "";
  }
  return GOTRA_ALIASES[base] ?? base;
}

/** True only when both gotras are known and identical after normalisation. */
export function sameGotra(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = normalizeGotra(a);
  const y = normalizeGotra(b);
  return x !== "" && x === y;
}
