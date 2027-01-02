import { NextResponse } from "next/server";
import { safeRoute } from "@/lib/api-safe";
import { getClientIp, readJsonBody } from "@/lib/auth";
import { jsonError } from "@/lib/guards";
import { BirthDetailsError, sanitizeManglikPerson, sanitizePerson } from "@/lib/mobile-birth-details";
import { checkSharedRateLimit } from "@/lib/shared-rate-limit";
import {
  renderMobileBiodataHtml,
  renderMobileBudgetHtml,
  renderMobileKundliHtml,
  renderMobileManglikHtml,
  renderMobileMatchHtml,
  type MobileBiodataFieldsInput,
  type PdfInkMode,
} from "@/lib/mobile-patrika-html";
import type { PatrikaBorderStyle, PatrikaLang } from "@/components/print/Patrika.shared";

export const runtime = "nodejs";

/** The renderer's limit for the photo data URL: about 850 KB of image. */
const MAX_PHOTO_DATA_URL = 1_200_000;

function normalizePhotoDataUrl(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().replace(/\s+/g, "") : "";
}

function sanitizeBiodataFields(raw: unknown): MobileBiodataFieldsInput {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const str = (k: keyof MobileBiodataFieldsInput, maxLen = 180) =>
    typeof src[k] === "string" ? src[k].trim().slice(0, maxLen) : "";
  return {
    invocation: str("invocation", 80),
    fullName: str("fullName", 80),
    dob: str("dob", 40),
    tob: str("tob", 40),
    pob: str("pob", 80),
    height: str("height", 40),
    community: str("community", 80),
    gotra: str("gotra", 120),
    rashi: str("rashi", 80),
    manglik: str("manglik", 80),
    education: str("education", 140),
    occupation: str("occupation", 140),
    income: str("income", 80),
    father: str("father", 160),
    mother: str("mother", 160),
    siblings: str("siblings", 160),
    familyType: str("familyType", 100),
    nativePlace: str("nativePlace", 100),
    hobbies: str("hobbies", 180),
    expectations: str("expectations", 280),
    contact: str("contact", 160),
    address: str("address", 200),
  };
}

async function handlePOST(req: Request) {
  if (!(await checkSharedRateLimit(`mobile-pdf:${getClientIp(req)}`, 30, 10 * 60 * 1000))) {
    return jsonError(429, "Too many Patrika PDF requests. Please wait a few minutes.");
  }

  // A biodata may carry a photo of up to 1.2 MB, which is more than the default request limit.
  const body = await readJsonBody<Record<string, unknown>>(req, 1.5 * 1024 * 1024);
  if (!body || typeof body.kind !== "string") {
    return NextResponse.json({ ok: false, error: "Invalid PDF request payload." }, { status: 400 });
  }

  const lang: PatrikaLang = body.lang === "hi" ? "hi" : "en";
  const ink: PdfInkMode = body.ink === "bw" ? "bw" : "colour";
  const borderStyle: PatrikaBorderStyle = body.borderStyle === "swastik" ? "swastik" : "classic";

  // Member app PDF exports NEVER include admin patrikaMeta stamp boxes.
  if (body.kind === "kundli") {
    const person = sanitizePerson(body.input, lang === "hi" ? "नमूना कुंडली" : "Sample Chart", "male");
    const gender = body.gender === "female" ? "female" : person.gender === "female" ? "female" : "male";
    const result = await renderMobileKundliHtml({
      input: person,
      gender,
      lang,
      borderStyle,
      ink,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.kind === "match") {
    const groom = sanitizePerson(body.groom, lang === "hi" ? "नमूना वर" : "Sample Groom", "male");
    const bride = sanitizePerson(body.bride, lang === "hi" ? "नमूना वधू" : "Sample Bride", "female");
    const result = await renderMobileMatchHtml({
      groom,
      bride,
      lang,
      borderStyle,
      ink,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.kind === "manglik") {
    const person = sanitizeManglikPerson(body.input, lang === "hi" ? "नमूना कुंडली" : "Sample Chart");
    const result = await renderMobileManglikHtml({
      input: person,
      lang,
      ink,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.kind === "biodata") {
    // A photo that cannot be used is reported, not silently left out of the biodata.
    const photo = normalizePhotoDataUrl(body.photoDataUrl);
    if (
      photo &&
      (photo.length > MAX_PHOTO_DATA_URL ||
        !/^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(photo))
    ) {
      return jsonError(422, "Use a JPG, PNG or WebP photo under 850 KB.");
    }
    const result = renderMobileBiodataHtml({
      fields: sanitizeBiodataFields(body.fields),
      theme: typeof body.theme === "string" ? body.theme : "ivory",
      photoDataUrl: photo || undefined,
      lang,
      ink,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.kind === "budget") {
    const weightsRaw =
      body.weights && typeof body.weights === "object" ? (body.weights as Record<string, number>) : undefined;
    const result = renderMobileBudgetHtml({
      totalBudget: typeof body.totalBudget === "number" ? body.totalBudget : undefined,
      guests: typeof body.guests === "number" ? body.guests : undefined,
      brideSharedSharePct: typeof body.brideSharedSharePct === "number" ? body.brideSharedSharePct : undefined,
      weights: weightsRaw,
      lang,
      ink,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json({ ok: false, error: "Unsupported PDF document kind." }, { status: 400 });
}

async function handlePOSTWithBirthErrors(req: Request) {
  try {
    return await handlePOST(req);
  } catch (err) {
    if (err instanceof BirthDetailsError) return jsonError(422, err.message);
    throw err;
  }
}

export const POST = safeRoute(handlePOSTWithBirthErrors);
