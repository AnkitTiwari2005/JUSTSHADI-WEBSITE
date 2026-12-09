import { NextResponse } from "next/server";
import { cmsJobApplications } from "@justshadi/db";
import { IndianMobileSchema } from "@justshadi/shared";
import { normalizeIndianMobile } from "@/lib/auth";
import { getDb, hasDatabase } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      jobId?: string;
      applicantName?: string;
      mobile?: string;
      email?: string;
      note?: string;
      website?: string;
    };
    if (body.website) {
      return NextResponse.json({ ok: false, error: "Invalid submission." }, { status: 400 });
    }
    if (!body.jobId || !body.applicantName || body.applicantName.trim().length < 2) {
      return NextResponse.json({ ok: false, error: "Select a role and enter your full name." }, { status: 422 });
    }
    const parsedMobile = IndianMobileSchema.safeParse(body.mobile ?? "");
    if (!parsedMobile.success) {
      return NextResponse.json({ ok: false, error: "Valid 10-digit Indian mobile number is required." }, { status: 422 });
    }
    if (!body.email || !body.email.includes("@")) {
      return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 422 });
    }

    if (hasDatabase()) {
      const db = getDb();
      await db.insert(cmsJobApplications).values({
        jobId: body.jobId,
        applicantName: body.applicantName.trim().slice(0, 100),
        mobile: normalizeIndianMobile(parsedMobile.data),
        email: body.email.trim().toLowerCase().slice(0, 160),
        note: body.note?.trim().slice(0, 1500) ?? null,
      });
    }

    return NextResponse.json({
      ok: true,
      message: "Application submitted! Our Rohini HR desk reviews applications weekly.",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not submit job application." }, { status: 400 });
  }
}
