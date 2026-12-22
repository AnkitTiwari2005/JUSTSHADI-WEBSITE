/**
 * Production-safe way to create (or recover) a staff account. The seed script refuses to run in production because it
 * also creates synthetic members, so a fresh deployment needs this to get its first Super Admin:
 *
 *   ADMIN_PHONE=9XXXXXXXXX ADMIN_EMAIL=you@company.com ADMIN_PASSWORD='a-long-unique-passphrase' npm run db:create-admin
 *
 * Optional: ADMIN_ROLE=SUPER_ADMIN|RM|MODERATOR (default SUPER_ADMIN).
 *           ADMIN_RESET=true   reset the password of an EXISTING staff account with this phone number (and sign it out everywhere).
 * Without ADMIN_PASSWORD a strong one-time password is generated and printed once. It is never stored in plain text.
 * Member accounts are never converted into staff accounts by this command.
 */
import { randomBytes, randomInt } from "node:crypto";
import { pathToFileURL } from "node:url";
import { eq, inArray, or } from "drizzle-orm";
import { normalizeIndianMobile, passwordStrengthIssue, IndianMobileSchema } from "@justshadi/shared";
import { createDb, hashPassword, sessions, users } from "./index.ts";

const ROLES = ["SUPER_ADMIN", "RM", "MODERATOR"] as const;
type StaffRole = (typeof ROLES)[number];

function generatePassword(): string {
  const U = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const L = "abcdefghijkmnopqrstuvwxyz";
  const D = "23456789";
  const S = "!@#$%&*?";
  const pick = (set: string) => set[randomInt(set.length)]!;
  for (let i = 0; i < 20; i++) {
    const chars = [pick(U), pick(U), pick(L), pick(L), pick(D), pick(D), pick(S)];
    const all = U + L + D + S;
    while (chars.length < 18) chars.push(pick(all));
    for (let k = chars.length - 1; k > 0; k--) {
      const j = randomInt(k + 1);
      [chars[k], chars[j]] = [chars[j]!, chars[k]!];
    }
    const pw = chars.join("");
    if (!passwordStrengthIssue(pw)) return pw;
  }
  throw new Error("could not generate a compliant password");
}

export async function createAdmin(env: NodeJS.ProcessEnv = process.env): Promise<{ created: boolean; reset: boolean; memberCode: string; generatedPassword?: string }> {
  const parsed = IndianMobileSchema.safeParse(env.ADMIN_PHONE ?? "");
  if (!parsed.success) throw new Error("ADMIN_PHONE must be a valid 10-digit Indian mobile number.");
  const phone = normalizeIndianMobile(parsed.data);
  const role = (env.ADMIN_ROLE ?? "SUPER_ADMIN").toUpperCase() as StaffRole;
  if (!ROLES.includes(role)) throw new Error(`ADMIN_ROLE must be one of ${ROLES.join(", ")}.`);
  const email = env.ADMIN_EMAIL ? env.ADMIN_EMAIL.trim().toLowerCase() : null;
  if (email && !/^[^\s@]{1,64}@[^\s@]{1,120}\.[^\s@]{2,24}$/.test(email)) throw new Error("ADMIN_EMAIL is not a valid email address.");

  let password = env.ADMIN_PASSWORD ?? "";
  let generated: string | undefined;
  if (!password) {
    password = generated = generatePassword();
  } else {
    const issue = passwordStrengthIssue(password, { mobile: phone, email: email ?? undefined });
    if (issue) throw new Error(`ADMIN_PASSWORD rejected: ${issue}`);
    if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters for a staff account.");
  }

  const phoneForms = [phone, `+91${phone}`, `91${phone}`];
  const db = createDb();
  const matches = await db
    .select({ id: users.id, role: users.role, memberCode: users.memberCode })
    .from(users)
    // Older imports may hold the number as +91XXXXXXXXXX: a member stored that way must still block the new staff account.
    .where(
      email
        ? or(inArray(users.phoneE164, phoneForms), eq(users.email, email))
        : inArray(users.phoneE164, phoneForms)
    );
  // The phone and the email must point at ONE account. If they match two different people, stop: resetting "the first one
  // found" could silently take over the wrong account.
  if (new Set(matches.map((m) => m.id)).size > 1) {
    throw new Error(`The phone number and the email belong to different accounts (${matches.map((m) => m.memberCode).join(", ")}). Fix the details and try again.`);
  }
  const existing = matches[0];

  if (existing) {
    if (existing.role !== "SUPER_ADMIN" && existing.role !== "RM" && existing.role !== "MODERATOR") {
      throw new Error("That phone number or email belongs to a member account. Use different contact details for staff.");
    }
    if (env.ADMIN_RESET !== "true") {
      throw new Error(`A staff account (${existing.memberCode}) already uses these details. Set ADMIN_RESET=true to reset its password.`);
    }
    await db.update(users).set({ passwordHash: hashPassword(password), accountStatus: "ACTIVE", failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(users.id, existing.id));
    await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.userId, existing.id));
    return { created: false, reset: true, memberCode: existing.memberCode, generatedPassword: generated };
  }

  const memberCode = `JS-STF-${randomBytes(3).toString("hex").toUpperCase()}`;
  await db.insert(users).values({
    memberCode,
    phoneE164: phone,
    email,
    passwordHash: hashPassword(password),
    role,
    accountStatus: "ACTIVE",
    phoneVerifiedAt: new Date(),
  });
  return { created: true, reset: false, memberCode, generatedPassword: generated };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createAdmin()
    .then((r) => {
      console.log(`[create-admin] ${r.created ? "created" : "password reset for"} staff account ${r.memberCode}.`);
      if (r.generatedPassword) console.log(`[create-admin] one-time password (shown once, store it securely): ${r.generatedPassword}`);
      console.log("[create-admin] sign in at /admin with this mobile number, email, or Staff ID to open /studio.");
      process.exit(0);
    })
    .catch((err) => {
      console.error(`[create-admin] ${err instanceof Error ? err.message : err}`);
      process.exit(1);
    });
}
