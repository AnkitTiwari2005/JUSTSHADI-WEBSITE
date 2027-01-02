export const MAX_SHOWCASE_VIDEO_UPLOAD_BYTES = 3_400_000;
export const MAX_SHOWCASE_DURATION_SEC = 60;

export interface AdaptiveVideoPlan {
  width: number;
  height: number;
  fps: number;
  videoBitsPerSecond: number;
  audioBitsPerSecond: number;
  encodeDurationSec: number;
  trimmedTo60s: boolean;
}

export interface CompressedShowcaseVideo {
  videoBlob: Blob;
  posterBlob: Blob | null;
  mimeType: "video/webm" | "video/mp4";
  codecLabel: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  durationSec: number;
  trimmedTo60s: boolean;
  keptOriginal: boolean;
}

/**
 * Calculates even canvas dimensions, FPS, and adaptive target bitrate so compressed output
 * stays crisp (~2.6-2.9 MB) well under Vercel's upload cap across short and longer clips.
 */
export function computeAdaptiveVideoPlan(params: {
  srcWidth: number;
  srcHeight: number;
  durationSec: number;
  keepAudio: boolean;
  pass?: 1 | 2;
}): AdaptiveVideoPlan {
  const pass = params.pass ?? 1;
  const maxWidth = pass === 1 ? 960 : 720;
  const fps = pass === 1 ? 24 : 20;
  const safeSrcW = Math.max(16, Math.round(params.srcWidth || 960));
  const safeSrcH = Math.max(16, Math.round(params.srcHeight || 540));
  const scale = Math.min(1, maxWidth / safeSrcW);
  const rawW = Math.round(safeSrcW * scale);
  const rawH = Math.round(safeSrcH * scale);
  const width = Math.max(2, rawW - (rawW % 2));
  const height = Math.max(2, rawH - (rawH % 2));

  const safeDur = Number.isFinite(params.durationSec) && params.durationSec > 0 ? params.durationSec : 12;
  const trimmedTo60s = safeDur > MAX_SHOWCASE_DURATION_SEC;
  const encodeDurationSec = Math.max(1, Math.min(MAX_SHOWCASE_DURATION_SEC, safeDur));

  const targetTotalBytes = pass === 1 ? 2_850_000 : 2_250_000;
  const audioBitsPerSecond = params.keepAudio ? (pass === 1 ? 64_000 : 48_000) : 0;
  const rawTotalBps = Math.floor((targetTotalBytes * 8) / encodeDurationSec);
  const videoBps = Math.max(220_000, Math.min(pass === 1 ? 1_150_000 : 780_000, rawTotalBps - audioBitsPerSecond));

  return {
    width,
    height,
    fps,
    videoBitsPerSecond: videoBps,
    audioBitsPerSecond,
    encodeDurationSec,
    trimmedTo60s,
  };
}

/**
 * Chooses the lightest high-efficiency codec supported natively by the browser's MediaRecorder.
 */
export function pickBestLightCodec(keepAudio: boolean): { mime: string; container: "video/webm" | "video/mp4"; label: string } | null {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return null;
  }
  const candidates: Array<{ mime: string; container: "video/webm" | "video/mp4"; label: string }> = keepAudio
    ? [
        { mime: "video/webm;codecs=vp9,opus", container: "video/webm", label: "VP9 WebM (Audio)" },
        { mime: "video/webm;codecs=vp9", container: "video/webm", label: "VP9 WebM" },
        { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", container: "video/mp4", label: "H.264 MP4 (Audio)" },
        { mime: "video/mp4", container: "video/mp4", label: "MP4" },
        { mime: "video/webm;codecs=vp8,opus", container: "video/webm", label: "VP8 WebM (Audio)" },
        { mime: "video/webm", container: "video/webm", label: "WebM" },
      ]
    : [
        { mime: "video/webm;codecs=vp9", container: "video/webm", label: "VP9 WebM" },
        { mime: "video/mp4;codecs=avc1.42E01E", container: "video/mp4", label: "H.264 MP4" },
        { mime: "video/mp4", container: "video/mp4", label: "MP4" },
        { mime: "video/webm;codecs=vp8", container: "video/webm", label: "VP8 WebM" },
        { mime: "video/webm", container: "video/webm", label: "WebM" },
      ];

  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mime)) return c;
    } catch {
      /* ignore unsupported probe */
    }
  }
  return null;
}

async function probeVideoMeta(objectUrl: string): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.muted = true;
    v.playsInline = true;
    v.onloadedmetadata = () => {
      const duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 10;
      const width = v.videoWidth || 960;
      const height = v.videoHeight || 540;
      v.src = "";
      resolve({ width, height, duration });
    };
    v.onerror = () => {
      v.src = "";
      reject(new Error("Could not read this video file. Please select a valid MP4, WebM, or MOV clip."));
    };
    v.src = objectUrl;
  });
}

async function captureWebpPoster(objectUrl: string, width: number, height: number, duration: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "auto";
    v.muted = true;
    v.playsInline = true;

    const cleanup = (res: Blob | null) => {
      v.onseeked = null;
      v.onerror = null;
      v.src = "";
      resolve(res);
    };

    const drawPoster = () => {
      try {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        const ctx = c.getContext("2d");
        if (!ctx) return cleanup(null);
        ctx.drawImage(v, 0, 0, width, height);
        c.toBlob((b) => cleanup(b), "image/webp", 0.82);
      } catch {
        cleanup(null);
      }
    };

    v.onloadeddata = () => {
      const seekAt = Math.min(1.0, Math.max(0, duration * 0.18));
      if (seekAt <= 0.05) {
        drawPoster();
        return;
      }
      v.onseeked = drawPoster;
      try {
        v.currentTime = seekAt;
      } catch {
        drawPoster();
      }
    };
    v.onerror = () => cleanup(null);
    v.src = objectUrl;
  });
}

async function runEncodePass(params: {
  objectUrl: string;
  plan: AdaptiveVideoPlan;
  codecMime: string;
  keepAudio: boolean;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}): Promise<Blob> {
  const { objectUrl, plan, codecMime, keepAudio, onProgress, signal } = params;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Compression cancelled."));
      return;
    }
    if (typeof document !== "undefined" && document.hidden) {
      reject(new Error("Compression stopped because this tab was hidden. Keep this tab open and try again."));
      return;
    }

    const v = document.createElement("video");
    v.preload = "auto";
    v.playsInline = true;
    v.muted = !keepAudio;
    v.volume = keepAudio ? 0.001 : 0;

    const canvas = document.createElement("canvas");
    canvas.width = plan.width;
    canvas.height = plan.height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx || typeof canvas.captureStream !== "function") {
      reject(new Error("This browser does not support in-browser video compression. Use Chrome, Edge, or Safari."));
      return;
    }

    const canvasStream = canvas.captureStream(plan.fps);
    let recorder: MediaRecorder | null = null;
    let timerId: number | null = null;
    let rafId: number | null = null;
    let finished = false;
    const chunks: Blob[] = [];

    const cleanup = () => {
      finished = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      signal?.removeEventListener("abort", onAbort);
      document.removeEventListener("visibilitychange", onHidden);
      try {
        v.pause();
        v.src = "";
      } catch {}
      canvasStream.getTracks().forEach((t) => t.stop());
    };

    const stopRecording = () => {
      if (finished) return;
      finished = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      } catch {
        cleanup();
        reject(new Error("Failed finalising compressed video stream."));
      }
    };

    const onAbort = () => {
      try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      } catch {}
      cleanup();
      reject(new Error("Compression cancelled."));
    };
    signal?.addEventListener("abort", onAbort);

    // A hidden tab stops drawing frames while the clip keeps playing, which would publish a frozen video.
    const onHidden = () => {
      if (!document.hidden || finished) return;
      try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      } catch {}
      cleanup();
      reject(new Error("Compression stopped because this tab was hidden. Keep this tab open and try again."));
    };
    document.addEventListener("visibilitychange", onHidden);

    v.onerror = () => {
      cleanup();
      reject(new Error("Video playback failed during encoding."));
    };

    v.oncanplay = async () => {
      if (finished || recorder) return;
      try {
        if (keepAudio) {
          const cap = v as unknown as {
            captureStream?: () => MediaStream;
            mozCaptureStream?: () => MediaStream;
          };
          const srcStream = cap.captureStream ? cap.captureStream() : cap.mozCaptureStream ? cap.mozCaptureStream() : null;
          if (srcStream) {
            for (const audioTrack of srcStream.getAudioTracks()) {
              canvasStream.addTrack(audioTrack);
            }
          }
        }

        recorder = new MediaRecorder(canvasStream, {
          mimeType: codecMime,
          videoBitsPerSecond: plan.videoBitsPerSecond,
          ...(keepAudio ? { audioBitsPerSecond: plan.audioBitsPerSecond } : {}),
        });
      } catch {
        cleanup();
        reject(new Error("Could not initialize browser video encoder."));
        return;
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const mime = codecMime.split(";")[0] || "video/webm";
        const out = new Blob(chunks, { type: mime });
        cleanup();
        resolve(out);
      };
      recorder.onerror = () => {
        cleanup();
        reject(new Error("Browser video recorder encountered an error."));
      };

      const startTime = performance.now();
      const maxMs = plan.encodeDurationSec * 1000 + 250;

      const drawTick = () => {
        if (finished) return;
        ctx.drawImage(v, 0, 0, plan.width, plan.height);
        const pct = Math.min(99, Math.round(((v.currentTime || 0) / plan.encodeDurationSec) * 100));
        onProgress?.(pct);
        if (v.ended || v.currentTime >= plan.encodeDurationSec || performance.now() - startTime >= maxMs) {
          stopRecording();
          return;
        }
        rafId = requestAnimationFrame(drawTick);
      };

      v.onended = stopRecording;
      recorder.start(250);
      try {
        await v.play();
      } catch {
        cleanup();
        reject(new Error("Browser blocked auto-play for compression canvas."));
        return;
      }
      timerId = window.setTimeout(stopRecording, maxMs + 1500);
      drawTick();
    };

    v.src = objectUrl;
  });
}

/**
 * Compresses any uploaded Admin video inside the browser into the lightest supported format
 * (VP9 WebM -> H.264 MP4 fallback) <= 3.4 MB while extracting a lightweight WebP poster.
 */
export async function compressShowcaseVideo(
  file: File,
  opts: {
    keepAudio?: boolean;
    onProgress?: (stage: string, pct: number) => void;
    signal?: AbortSignal;
  } = {}
): Promise<CompressedShowcaseVideo> {
  const keepAudio = Boolean(opts.keepAudio);
  const objectUrl = URL.createObjectURL(file);

  try {
    opts.onProgress?.("Inspecting video & creating poster frame", 5);
    const meta = await probeVideoMeta(objectUrl);
    const plan1 = computeAdaptiveVideoPlan({
      srcWidth: meta.width,
      srcHeight: meta.height,
      durationSec: meta.duration,
      keepAudio,
      pass: 1,
    });

    const posterBlob = await captureWebpPoster(objectUrl, plan1.width, plan1.height, meta.duration);
    const codec = pickBestLightCodec(keepAudio);

    const fileBaseMime = file.type.split(";")[0]?.toLowerCase() ?? "";
    const fileAlreadyAccepted = fileBaseMime === "video/mp4" || fileBaseMime === "video/webm";

    if (!codec) {
      if (fileAlreadyAccepted && file.size <= MAX_SHOWCASE_VIDEO_UPLOAD_BYTES && meta.width <= 1280) {
        opts.onProgress?.("Ready", 100);
        return {
          videoBlob: file,
          posterBlob,
          mimeType: fileBaseMime as "video/webm" | "video/mp4",
          codecLabel: fileBaseMime === "video/mp4" ? "MP4" : "WebM",
          originalBytes: file.size,
          compressedBytes: file.size,
          width: meta.width,
          height: meta.height,
          durationSec: plan1.encodeDurationSec,
          trimmedTo60s: plan1.trimmedTo60s,
          keptOriginal: true,
        };
      }
      throw new Error("In-browser video compression requires Chrome, Edge, or modern Safari with MediaRecorder support.");
    }

    opts.onProgress?.(`Compressing cleanly with ${codec.label}`, 12);
    let encoded = await runEncodePass({
      objectUrl,
      plan: plan1,
      codecMime: codec.mime,
      keepAudio,
      onProgress: (p) => opts.onProgress?.(`Optimising (${codec.label})`, Math.max(12, Math.min(88, Math.round(p * 0.85)))),
      signal: opts.signal,
    });

    let activePlan = plan1;

    if (encoded.size > MAX_SHOWCASE_VIDEO_UPLOAD_BYTES) {
      opts.onProgress?.("Running ultra-light second pass to fit fast web delivery", 89);
      const plan2 = computeAdaptiveVideoPlan({
        srcWidth: meta.width,
        srcHeight: meta.height,
        durationSec: meta.duration,
        keepAudio,
        pass: 2,
      });
      encoded = await runEncodePass({
        objectUrl,
        plan: plan2,
        codecMime: codec.mime,
        keepAudio,
        onProgress: (p) => opts.onProgress?.("Tightening file size", Math.min(99, 89 + Math.round(p * 0.1))),
        signal: opts.signal,
      });
      activePlan = plan2;
    }

    if (fileAlreadyAccepted && file.size <= 1_400_000 && file.size < encoded.size && !plan1.trimmedTo60s && !keepAudio) {
      opts.onProgress?.("Ready (original clip already ultra-compact)", 100);
      return {
        videoBlob: file,
        posterBlob,
        mimeType: fileBaseMime as "video/webm" | "video/mp4",
        codecLabel: fileBaseMime === "video/mp4" ? "MP4 (Original Compact)" : "WebM (Original Compact)",
        originalBytes: file.size,
        compressedBytes: file.size,
        width: meta.width,
        height: meta.height,
        durationSec: activePlan.encodeDurationSec,
        trimmedTo60s: false,
        keptOriginal: true,
      };
    }

    if (encoded.size > MAX_SHOWCASE_VIDEO_UPLOAD_BYTES) {
      throw new Error(
        `Even after optimization, this clip is ${(encoded.size / (1024 * 1024)).toFixed(2)} MB (limit 3.4 MB). Please trim the clip under 30 seconds and retry.`
      );
    }

    opts.onProgress?.("Optimization complete", 100);
    return {
      videoBlob: encoded,
      posterBlob,
      mimeType: codec.container,
      codecLabel: codec.label,
      originalBytes: file.size,
      compressedBytes: encoded.size,
      width: activePlan.width,
      height: activePlan.height,
      durationSec: activePlan.encodeDurationSec,
      trimmedTo60s: activePlan.trimmedTo60s,
      keptOriginal: false,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
