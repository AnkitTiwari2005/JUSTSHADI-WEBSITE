import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { otpVerifications, users } from "@justshadi/db";
import { getDb } from "@/lib/db";
import {
  createSession,
  deliverOtp,
  formatSessionDisplayName,
  STAFF_SESSION_TTL_MS,
  isStaffRole,
  setSessionCookie,
  wantsBodyToken,
  writeAuditLog,
  type IssuedOtp,
} from "@/lib/auth";
import {
  formatStaffRoleLabel,
  parseStaffIdentifier,
  type ParsedStaffIdentifier,
} from "@/lib/admin-identifier";

export interface AdminOtpChannelStatus {
  resendConfigured: boolean;
  msg91Configured: boolean;
  consoleAllowed: boolean;
  remoteConfigured: boolean;
  deliveryMode: "email_and_sms" | "email" | "sms" | "server_log" | "unconfigured";
}

export function getAdminOtpChannelStatus(): AdminOtpChannelStatus {
  const resendConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  const msg91Configured =
    (process.env.OTP_PROVIDER ?? "console") === "msg91" &&
    Boolean(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID);
  // Codes are only ever printed to the server log outside production. (It used to depend on the site hostname, so a staging or
  // custom domain running NODE_ENV=production leaked admin codes into the logs instead of failing as "unconfigured".)
  const consoleAllowed = process.env.NODE_ENV !== "production";
  const remoteConfigured = resendConfigured || msg91Configured;

  const deliveryMode: AdminOtpChannelStatus["deliveryMode"] =
    resendConfigured && msg91Configured
      ? "email_and_sms"
      : resendConfigured
      ? "email"
      : msg91Configured
      ? "sms"
      : consoleAllowed
      ? "server_log"
      : "unconfigured";

  return { resendConfigured, msg91Configured, consoleAllowed, remoteConfigured, deliveryMode };
}

/** Looks up an account by Email, Staff Code, or Mobile and returns it ONLY if it holds a staff role. */
export async function findStaffUserByParsed(
  parsed: ParsedStaffIdentifier
): Promise<typeof users.$inferSelect | null> {
  const db = getDb();
  let rows: (typeof users.$inferSelect)[] = [];

  if (parsed.kind === "email") {
    rows = await db.select().from(users).where(eq(users.email, parsed.normalized)).limit(1);
  } else if (parsed.kind === "code") {
    rows = await db.select().from(users).where(eq(users.memberCode, parsed.normalized)).limit(1);
  } else {
    rows = await db
      .select()
      .from(users)
      .where(inArray(users.phoneE164, [parsed.normalized, `+91${parsed.normalized}`]))
      .limit(1);
  }

  const u = rows[0];
  if (!u || !isStaffRole(u.role)) return null;
  return u;
}

export { parseStaffIdentifier };

async function sendResendAdminOtpEmail(email: string, code: string, roleLabel: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return false;
  const from = process.env.EMAIL_FROM?.trim() || "JustShadi Security <support@justshadi.in>";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: `JustShadi Studio Admin Sign-In Code: ${code}`,
        text: `Your ${roleLabel} verification code for JustShadi Studio Desk is ${code}. It expires in 10 minutes. If you did not request this login, lock your account with a Super Admin immediately.`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#FAF6EF;border:1px solid #C89B3C;border-radius:16px;color:#2D0812">
  <p style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#7A5612;margin:0 0 8px">JustShadi Studio Desk · Authorized Staff</p>
  <h2 style="margin:0 0 12px;font-size:22px">${roleLabel} Verification Code</h2>
  <p style="font-size:14px;line-height:1.5;margin:0 0 18px">Enter this single-use 6-digit code in the Admin Portal within 10 minutes:</p>
  <div style="font-size:28px;font-weight:800;letter-spacing:0.25em;padding:14px 18px;background:#2D0812;color:#F3E5AB;border-radius:12px;text-align:center">${code}</div>
  <p style="font-size:12px;color:#5A444B;margin:16px 0 0">Never forward this code. If you did not initiate this request, alert the Super Admin.</p>
</div>`,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error("[JustShadi Admin OTP] Resend rejected request", { status: res.status });
      return false;
    }
    return true;
  } catch (err) {
    console.error("[JustShadi Admin OTP] Resend request failed", err instanceof Error ? err.name : "unknown");
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Dispatches an Admin OTP over Email (Resend) and/or SMS (MSG91), falling back to server logs only in non-prod
 * preview. Never returns a plaintext OTP code in HTTP JSON (`STAFF-2`).
 */
export async function deliverAdminOtpChallenge(
  issued: IssuedOtp,
  staffUser: typeof users.$inferSelect
): Promise<boolean> {
  const status = getAdminOtpChannelStatus();
  let emailDelivered = false;
  let smsDelivered = false;

  if (status.resendConfigured && staffUser.email) {
    emailDelivered = await sendResendAdminOtpEmail(
      staffUser.email,
      issued.code,
      formatStaffRoleLabel(staffUser.role)
    );
  }

  if (status.msg91Configured) {
    const out = await deliverOtp(issued, staffUser.phoneE164, "admin_login", {
      allowPreview: false,
      skipRevokeOnFail: true,
    });
    smsDelivered = out.delivered;
  } else if (!emailDelivered && status.consoleAllowed) {
    console.info(
      `[JustShadi Admin OTP][${staffUser.role}] code_target=****${staffUser.phoneE164.slice(-4)} code=${issued.code}`
    );
    return true;
  }

  const delivered = emailDelivered || smsDelivered;
  if (!delivered) {
    const db = getDb();
    await db.update(otpVerifications).set({ consumedAt: new Date() }).where(eq(otpVerifications.id, issued.id));
  }
  return delivered;
}

export async function finalizeAdminSession(
  req: Request,
  user: typeof users.$inferSelect,
  auditAction: "LOGIN_ADMIN_PASSWORD" | "LOGIN_ADMIN_OTP"
) {
  const session = await createSession(user.id, req.headers.get("user-agent") ?? "studio-admin", { ttlMs: STAFF_SESSION_TTL_MS });
  await setSessionCookie(session.rawToken, session.expiresAt);
  await writeAuditLog(user.id, auditAction, "users", user.id, { role: user.role, memberCode: user.memberCode });

  return NextResponse.json({
    ok: true,
    ...(wantsBodyToken(req) ? { sessionToken: session.rawToken } : {}),
    user: {
      id: user.id,
      role: user.role,
      memberCode: user.memberCode,
      firstName: formatSessionDisplayName(user.role, null),
      mobile: user.phoneE164,
      onboardingStage: 0,
      phoneVerified: Boolean(user.phoneVerifiedAt),
    },
  });
}
