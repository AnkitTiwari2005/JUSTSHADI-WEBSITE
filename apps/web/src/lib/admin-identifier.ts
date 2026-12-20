import { IndianMobileSchema } from "@justshadi/shared";

/** Staff codes look like JS-STAFF-01, JS-STF-ABCD, or test-generated JS* codes. */
const STAFF_CODE_RE = /^js[a-z0-9_-]{4,22}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ParsedStaffIdentifier {
  kind: "email" | "code" | "mobile";
  normalized: string;
}

/** Parses Staff Email, Staff ID / Code (JS-STAFF-01), or 10-digit Indian Mobile cleanly without DB side effects. */
export function parseStaffIdentifier(raw: string): ParsedStaffIdentifier | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 160) return null;

  if (trimmed.includes("@")) {
    const email = trimmed.toLowerCase();
    return EMAIL_RE.test(email) ? { kind: "email", normalized: email } : null;
  }

  if (STAFF_CODE_RE.test(trimmed)) {
    return { kind: "code", normalized: trimmed.toUpperCase() };
  }

  const parsedMob = IndianMobileSchema.safeParse(trimmed);
  if (parsedMob.success) {
    return { kind: "mobile", normalized: parsedMob.data };
  }
  return null;
}

/** Canonical isolated target key inside otp_verifications for Staff OTP challenges. */
export function adminOtpTargetKey(userId: string): string {
  return `admin:${userId}`;
}

export function formatStaffRoleLabel(role: string): string {
  if (role === "SUPER_ADMIN") return "Rohini Super Admin";
  if (role === "RM") return "Relationship Manager";
  if (role === "MODERATOR") return "Studio Moderator";
  return "Staff Operator";
}
