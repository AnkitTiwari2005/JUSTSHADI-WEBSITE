import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { decryptAtRest, mediaBlobs, platformSettings } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import { safeRoute } from "@/lib/api-safe";
import {
  parseByteRange,
  sanitizeShowcaseMime,
  SHOWCASE_POSTER_BLOB_KEY,
  SHOWCASE_VIDEO_BLOB_KEY,
} from "@/lib/showcase-media";

export const dynamic = "force-dynamic";

// A <video> asks for the same file in many byte ranges, so keep the one decoded copy instead of
// reading megabytes from the database every time. `version` changes on every upload or reset.
let decodedVideo: { key: string; version: string; mime: string; buf: Buffer } | null = null;

async function handleGET(req: Request) {
  if (!hasDatabase()) {
    return NextResponse.json({ ok: false, error: "Showcase media unavailable." }, { status: 404 });
  }

  const reqUrl = new URL(req.url);
  const wantPoster = reqUrl.searchParams.get("poster") === "1";
  const db = getDb();

  const [settings] = await db
    .select({ deskConfig: platformSettings.deskConfig })
    .from(platformSettings)
    .where(eq(platformSettings.id, 1))
    .limit(1);

  const showcase = settings?.deskConfig?.showcaseMedia;
  if (!showcase || showcase.type !== "video" || !showcase.videoBlobKey) {
    return NextResponse.json({ ok: false, error: "No showcase video configured." }, { status: 404 });
  }

  if (wantPoster) {
    const posterKey = showcase.posterBlobKey || SHOWCASE_POSTER_BLOB_KEY;
    const [posterBlob] = await db.select().from(mediaBlobs).where(eq(mediaBlobs.mediaKey, posterKey)).limit(1);
    if (!posterBlob) {
      return NextResponse.json({ ok: false, error: "Showcase poster unavailable." }, { status: 404 });
    }
    const posterBuf = Buffer.from(decryptAtRest(posterBlob.dataBase64, posterBlob.mediaKey), "base64");
    const safeImgMime =
      posterBlob.mimeType === "image/webp" || posterBlob.mimeType === "image/jpeg" || posterBlob.mimeType === "image/png"
        ? posterBlob.mimeType
        : "image/webp";

    const version = showcase.updatedAt ?? "";
    const posterCacheControl =
      version && reqUrl.searchParams.get("v") === version ? "public, max-age=3600" : "public, max-age=60";

    return new NextResponse(new Uint8Array(posterBuf), {
      status: 200,
      headers: {
        "Content-Type": safeImgMime,
        "Content-Length": String(posterBuf.byteLength),
        "Cache-Control": posterCacheControl,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const blobKey = showcase.videoBlobKey || SHOWCASE_VIDEO_BLOB_KEY;
  const version = showcase.updatedAt ?? "";
  let video = decodedVideo?.key === blobKey && decodedVideo.version === version ? decodedVideo : null;
  if (!video) {
    const [blob] = await db.select().from(mediaBlobs).where(eq(mediaBlobs.mediaKey, blobKey)).limit(1);
    if (!blob) {
      return NextResponse.json({ ok: false, error: "Showcase video blob missing." }, { status: 404 });
    }
    video = decodedVideo = {
      key: blobKey,
      version,
      mime: sanitizeShowcaseMime(blob.mimeType) ?? "video/webm",
      buf: Buffer.from(decryptAtRest(blob.dataBase64, blob.mediaKey), "base64"),
    };
  }

  const safeVideoMime = video.mime;
  const videoBuf = video.buf;
  const total = videoBuf.byteLength;
  const parsedRange = parseByteRange(req.headers.get("range"), total);

  if (parsedRange === "unsatisfiable") {
    return new NextResponse(null, {
      status: 416,
      headers: {
        "Content-Range": `bytes */${total}`,
        "Accept-Ranges": "bytes",
      },
    });
  }

  const slice = parsedRange.status === 206 ? videoBuf.subarray(parsedRange.start, parsedRange.end + 1) : videoBuf;
  const headers: Record<string, string> = {
    "Content-Type": safeVideoMime,
    "Accept-Ranges": "bytes",
    "Content-Length": String(slice.byteLength),
    // The page links the video with its version, so that address can be kept longer. Not forever:
    // a video removed by the admin (for example on a couple's request) must stop being served.
    "Cache-Control":
      version && reqUrl.searchParams.get("v") === version ? "public, max-age=3600" : "public, max-age=60",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": 'inline; filename="justshadi-showcase.' + (safeVideoMime === "video/mp4" ? "mp4" : "webm") + '"',
  };
  if (parsedRange.status === 206) {
    headers["Content-Range"] = `bytes ${parsedRange.start}-${parsedRange.end}/${total}`;
  }

  return new NextResponse(new Uint8Array(slice), {
    status: parsedRange.status,
    headers,
  });
}

export const GET = safeRoute(handleGET);
