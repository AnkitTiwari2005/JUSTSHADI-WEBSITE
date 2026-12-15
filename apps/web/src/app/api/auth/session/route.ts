import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";

export async function GET(req: Request) {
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
      firstName: ctx.profile?.firstName ?? (ctx.user.role === "SUPER_ADMIN" ? "Rohini Admin" : "Member"),
      onboardingStage: ctx.profile?.onboardingStage ?? 0,
      activePlanCode: ctx.activePlanCode,
      phoneVerified: ctx.phoneVerified,
    },
  });
}
