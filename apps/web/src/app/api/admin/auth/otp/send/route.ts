import { after, NextResponse } from "next/server";
import { checkRateLimit, getClientIp, issueOtp, readJsonBody } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { adminOtpTargetKey } from "@/lib/admin-identifier";
import {
  deliverAdminOtpChallenge,
  findStaffUserByParsed,
  getAdminOtpChannelStatus,
  parseStaffIdentifier,
} from "@/lib/admin-auth";
import { safeRoute } from "@/lib/api-safe";

const UNIFORM_ADMIN_OTP_MESSAGE =
  "If an active staff account matches this identifier, a 6-digit verification code has been dispatched.";

async function handlePOST(req: Request) {
  try {
    if (!hasDatabase()) {
      return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
    }
    const status = getAdminOtpChannelStatus();
    if (status.deliveryMode === "unconfigured") {
      return NextResponse.json(
        {
          ok: false,
          error: "Admin OTP delivery (Email or SMS) is not configured yet. Sign in using Staff ID & Password.",
        },
        { status: 503 }
      );
    }

    const body = await readJsonBody<{ identifier?: unknown }>(req, 4 * 1024);
    if (!body) {
      return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }
    const rawId = typeof body.identifier === "string" ? body.identifier.trim() : "";
    const parsed = parseStaffIdentifier(rawId);
    if (!parsed) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid Staff ID (JS-STAFF-*), staff email, or 10-digit mobile." },
        { status: 422 }
      );
    }

    const ip = getClientIp(req);
    if (!checkRateLimit(`adminotpsend:ip:${ip}`, 12, 10 * 60 * 1000) || !checkRateLimit(`adminotpsend:${ip}:${parsed.normalized}`, 4, 5 * 60 * 1000)) {
      return NextResponse.json({ ok: false, error: "Please wait before requesting another Admin OTP." }, { status: 429 });
    }

    const uniform = () =>
      NextResponse.json({
        ok: true,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        deliveryMode: status.deliveryMode,
        message: UNIFORM_ADMIN_OTP_MESSAGE,
      });

    const user = await findStaffUserByParsed(parsed);
    if (!user || user.accountStatus === "SUSPENDED" || user.accountStatus === "DELETION_PENDING") {
      return uniform();
    }

    const issued = await issueOtp(adminOtpTargetKey(user.id), "admin_login", ip);
    if (!issued) return uniform();

    if (status.remoteConfigured) {
      after(async () => {
        try {
          await deliverAdminOtpChallenge(issued, user);
        } catch (err) {
          console.error("[admin/otp/send] deferred delivery failed", err instanceof Error ? err.message : "unknown");
        }
      });
      return uniform();
    }

    await deliverAdminOtpChallenge(issued, user);
    return uniform();
  } catch (err) {
    console.error("[admin/otp/send] failed", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ ok: false, error: "Unable to dispatch Admin OTP right now." }, { status: 500 });
  }
}

export const POST = safeRoute(handlePOST);
