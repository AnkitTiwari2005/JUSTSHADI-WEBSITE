import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { cmsJobApplications, cmsJobs } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { checkRateLimit, getClientIp, normalizeIndianMobile, readJsonBody } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function handlePOST(req: Request) {
  if (!checkRateLimit(`career:${getClientIp(req)}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Too many applications submitted. Please try again later." }, { status: 429 });
  }

  const body = await readJsonBody<{
    jobId?: string;
    applicantName?: string;
    mobile?: string;
    email?: string;
    note?: string;
    website?: string;
  }>(req);
  if (!body || body.website) {
    return NextResponse.json({ ok: false, error: "Invalid submission." }, { status: 400 });
  }
  if (typeof body.jobId !== "string" || !UUID_RE.test(body.jobId) || typeof body.applicantName !== "string" || body.applicantName.trim().length < 2) {
    return NextResponse.json({ ok: false, error: "Select an open role and enter your full name." }, { status: 422 });
  }
  const parsedMobile = IndianMobileSchema.safeParse(body.mobile ?? "");
  if (!parsedMobile.success) {
    return NextResponse.json({ ok: false, error: "Valid 10-digit Indian mobile number is required." }, { status: 422 });
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 422 });
  }

  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Applications are temporarily unavailable. Please call 011-41424098." }, { status: 503 });
  }
  try {
    const db = getDb();
    const [job] = await db
      .select({ id: cmsJobs.id })
      .from(cmsJobs)
      .where(and(eq(cmsJobs.id, body.jobId), eq(cmsJobs.isActive, true)))
      .limit(1);
    if (!job) {
      return NextResponse.json({ ok: false, error: "Selected position is no longer active." }, { status: 404 });
    }
    await db.insert(cmsJobApplications).values({
      jobId: job.id,
      applicantName: body.applicantName.trim().slice(0, 100),
      mobile: normalizeIndianMobile(parsedMobile.data),
      email: email.slice(0, 160),
      note: typeof body.note === "string" ? body.note.trim().slice(0, 1500) || null : null,
    });
  } catch (err) {
    console.error("[careers/apply] failed:", err);
    return NextResponse.json({ ok: false, error: "We could not submit your application. Please try again shortly." }, { status: 503 });
  }

  return NextResponse.json({
    ok: true,
    message: "Application submitted! Our Rohini HR desk reviews applications weekly.",
  });
}

export const POST = safeRoute(handlePOST);
