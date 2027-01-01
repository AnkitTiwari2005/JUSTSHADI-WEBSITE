import { NextResponse } from "next/server";
import { checkRateLimit, getSessionContext, isStaffRole, writeAuditLogStrict } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";
import { MAX_POST_PDF_PREVIEW_BYTES } from "@/lib/browser-pdf-compat";
import { PdfPreviewError, renderPdfPageToJpeg } from "@/lib/server-pdf-preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser or same-origin callers omitting Origin
  try {
    const reqUrl = new URL(req.url);
    const origUrl = new URL(origin);
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const expectedHost = forwardedHost || req.headers.get("host") || reqUrl.host;
    return origUrl.host.toLowerCase() === expectedHost.toLowerCase();
  } catch {
    return false;
  }
}

async function handlePOST(req: Request) {
  const ctx = await getSessionContext(req);
  if (!ctx) {
    return NextResponse.json({ ok: false, error: "Sign in to preview biodata PDFs." }, { status: 401 });
  }
  if (!isStaffRole(ctx.user.role)) {
    return NextResponse.json({ ok: false, error: "Forbidden: staff access required." }, { status: 403 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Cross-origin request rejected." }, { status: 403 });
  }
  if (!checkRateLimit(`pdf-preview:${ctx.user.id}`, 90, 60_000)) {
    return NextResponse.json({ ok: false, error: "Too many PDF preview requests. Please wait a moment." }, { status: 429 });
  }

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > MAX_POST_PDF_PREVIEW_BYTES) {
    return NextResponse.json({ ok: false, error: "PDF is larger than 4.2 MB; use inline browser preview." }, { status: 413 });
  }

  const url = new URL(req.url);
  const page = Number(url.searchParams.get("page") || "1");
  const width = Number(url.searchParams.get("width") || "1100");

  const buf = await req.arrayBuffer();
  if (buf.byteLength === 0) {
    return NextResponse.json({ ok: false, error: "Missing PDF data." }, { status: 400 });
  }
  if (buf.byteLength > MAX_POST_PDF_PREVIEW_BYTES) {
    return NextResponse.json({ ok: false, error: "PDF is larger than 4.2 MB; use inline browser preview." }, { status: 413 });
  }

  try {
    const rendered = await renderPdfPageToJpeg(new Uint8Array(buf), { page, width });
    if (rendered.page === 1 && hasDatabase()) {
      await writeAuditLogStrict(ctx.user.id, "PDF_PREVIEW_RENDERED", "studio_tool", null, {
        pageCount: rendered.pageCount,
        width: rendered.width,
      });
    }
    return new NextResponse(new Uint8Array(rendered.jpeg), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-PDF-Page-Count": String(rendered.pageCount),
        "X-PDF-Page": String(rendered.page),
        "X-PDF-Width": String(rendered.width),
        "X-PDF-Height": String(rendered.height),
      },
    });
  } catch (err) {
    if (err instanceof PdfPreviewError) {
      const msg = err.status === 413 ? "This PDF is too large or too complex for this preview; use the browser preview." : "Could not render PDF preview.";
      return NextResponse.json({ ok: false, error: msg }, { status: err.status });
    }
    throw err;
  }
}

export const POST = safeRoute(handlePOST);
