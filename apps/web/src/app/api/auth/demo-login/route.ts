import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/auth";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  if (!checkRateLimit(`demologin:${ip}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  }
  return NextResponse.json(
    { ok: false, error: "Demo accounts have been removed. Please register or sign in with a real account." },
    { status: 410 }
  );
}
