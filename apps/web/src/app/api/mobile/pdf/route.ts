import { NextResponse } from "next/server";
import type { ExtendedKundliInput } from "@justshadi/kundli";
import { safeRoute } from "@/lib/api-safe";
import { getClientIp, readJsonBody } from "@/lib/auth";
import { jsonError } from "@/lib/guards";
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

function sanitizePerson(raw: unknown, fallbackName: string, defaultGender: "male" | "female"): ExtendedKundliInput {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const mode = src.mode === "nakshatra" || src.mode === "name" ? src.mode : "birth";
  const ayanamsa = src.ayanamsa === "raman" ? "raman" : "lahiri";
  const rahuMode = src.rahuMode === "mean" ? "mean" : "true";
  const gender = src.gender === "female" ? "female" : src.gender === "male" ? "male" : defaultGender;

  const str = (v: unknown, maxLen: number) =>
    typeof v === "string" ? v.trim().slice(0, maxLen) : undefined;
  const num = (v: unknown, min: number, max: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
  };

  return {
    name: str(src.name, 80) || fallbackName,
    mode,
    dob: typeof src.dob === "string" && /^\d{4}-\d{2}-\d{2}$/.test(src.dob) ? src.dob : "1995-05-15",
    time: typeof src.time === "string" && /^\d{2}:\d{2}(:\d{2})?$/.test(src.time) ? src.time.slice(0, 5) : "10:30",
    timeUnknown: Boolean(src.timeUnknown),
    place: str(src.place, 100) || "New Delhi, Delhi",
    lat: num(src.lat, -90, 90) ?? 28.6139,
    lng: num(src.lng, -180, 180) ?? 77.209,
    tzOffsetHours: num(src.tzOffsetHours, -12, 14) ?? 5.5,
    rashiIndex: num(src.rashiIndex, 0, 11),
    nakshatraIndex: num(src.nakshatraIndex, 0, 26),
    charan: num(src.charan, 1, 4),
    ayanamsa,
    rahuMode,
    gender,
  };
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

  const body = await readJsonBody<Record<string, unknown>>(req);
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
    const person = sanitizePerson(body.input, lang === "hi" ? "नमूना कुंडली" : "Sample Chart", "male");
    const result = await renderMobileManglikHtml({
      input: person,
      lang,
      ink,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  }

  if (body.kind === "biodata") {
    const result = renderMobileBiodataHtml({
      fields: sanitizeBiodataFields(body.fields),
      theme: typeof body.theme === "string" ? body.theme : "ivory",
      photoDataUrl: typeof body.photoDataUrl === "string" ? body.photoDataUrl : undefined,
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

export const POST = safeRoute(handlePOST);
