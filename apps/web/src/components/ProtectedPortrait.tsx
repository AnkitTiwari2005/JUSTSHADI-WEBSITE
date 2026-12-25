"use client";

import React from "react";
import Image from "next/image";
import { Lock } from "lucide-react";

/** "Dr. Rashi M. studio portrait" -> "RM" */
function initialsOf(label: string): string {
  const words = label
    .replace(/\bstudio portrait\b/i, "")
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}]/gu, ""))
    .filter((w) => w && !/^(dr|mr|mrs|ms|prof|er|ca|adv|capt|col|maj)$/i.test(w));
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

const MONOGRAM_TONES = ["js-mono-maroon", "js-mono-marigold", "js-mono-plum", "js-mono-sage"] as const;

function Monogram({ label }: { label: string }) {
  const initials = initialsOf(label);
  const tone = MONOGRAM_TONES[[...label].reduce((n, c) => n + c.charCodeAt(0), 0) % MONOGRAM_TONES.length];
  return (
    <div role="img" aria-label={`${label.replace(/\s*studio portrait$/i, "")} (no photo yet)`} className={`js-monogram ${tone}`}>
      <div className="js-monogram-arch">
        <span aria-hidden="true" className="js-monogram-initials">{initials || "JS"}</span>
        <span aria-hidden="true" className="js-monogram-rule" />
        <span aria-hidden="true" className="js-monogram-note">Photo coming soon</span>
      </div>
    </div>
  );
}

/**
 * Protected portrait wrapper combining baked watermarked WebP assets with DOM copy/drag deterrence
 * and a dignified frosted Privacy-Locked Shield when member visibility is gated.
 */
export function ProtectedPortrait({
  src,
  alt,
  sizes,
  priority = false,
  loading,
  className = "object-cover object-top",
  locked = false,
  lockLabel = "Protected Photo · Request Access",
  showCornerSeal = true,
  signedIn = false,
  photoVisibility,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  loading?: "eager" | "lazy";
  className?: string;
  locked?: boolean;
  lockLabel?: string;
  showCornerSeal?: boolean;
  signedIn?: boolean;
  photoVisibility?: string;
}) {
  if (locked) {
    const guestMembersOnly = !signedIn && photoVisibility === "ALL_SIGNED_IN";
    const resolvedTitle = guestMembersOnly ? "Sign In to View Portrait" : lockLabel;
    const resolvedNote = guestMembersOnly
      ? "Free 45-second sign-in unlocks watermarked photos"
      : "Visible only after acceptance or photo approval";
    return (
      <div
        className="absolute inset-0 bg-maroon-deep jali-dark flex flex-col items-center justify-center p-4 text-center text-ivory select-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="w-11 h-11 rounded-full bg-gold/20 border border-gold/55 flex items-center justify-center mb-2">
          <Lock className="w-5 h-5 text-gold-soft" />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-gold-soft">{resolvedTitle}</span>
        <span className="text-[11px] text-ivory/80 mt-0.5 max-w-[24ch]">{resolvedNote}</span>
      </div>
    );
  }

  const isPlaceholderSvg = src.includes("no-portrait");
  // No photo yet: show the member's initials in a jharokha arch instead of the same grey figure on every card.
  if (isPlaceholderSvg) return <Monogram label={alt} />;
  const skipOptimizer = src.startsWith("/api/");
  return (
    <div
      className="absolute inset-0 select-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    >
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized={skipOptimizer}
        sizes={sizes}
        priority={priority}
        loading={loading}
        draggable={false}
        className={`${className} select-none`}
      />
      {showCornerSeal && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-maroon-deep/75 border border-gold/30 text-[10px] font-bold uppercase tracking-[0.14em] text-ivory/95 shadow-xs"
        >
          JustShadi · Protected
        </span>
      )}
    </div>
  );
}
