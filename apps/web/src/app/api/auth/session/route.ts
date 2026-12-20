import { NextResponse } from "next/server";
import { formatSessionDisplayName, getSessionContext } from "@/lib/auth";
import { safeRoute } from "@/lib/api-safe";

async function handleGET(req: Request) {
  const ctx = await getSessionContext(req);
  if (!ctx) {
    return NextResponse.json({ ok: true, signedIn: false, user: null });
  }
  return NextResponse.json({
    ok: true,
    signedIn: true,
    actingAsDelegate: ctx.actingAsDelegate,
    user: {
      id: ctx.user.id,
      role: ctx.user.role,
      firstName: formatSessionDisplayName(ctx.user.role, ctx.profile?.firstName),
      onboardingStage: ctx.profile?.onboardingStage ?? 0,
      activePlanCode: ctx.activePlanCode,
      phoneVerified: ctx.phoneVerified,
    },
  });
}

export const GET = safeRoute(handleGET);
