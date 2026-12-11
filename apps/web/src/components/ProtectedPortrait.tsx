"use client";

import React from "react";
import Image from "next/image";
import { Lock } from "lucide-react";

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
}) {
  if (locked) {
    return (
      <div
        className="absolute inset-0 bg-maroon-deep jali-dark flex flex-col items-center justify-center p-4 text-center text-ivory select-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="w-11 h-11 rounded-full bg-gold/20 border border-gold/55 flex items-center justify-center mb-2">
          <Lock className="w-5 h-5 text-gold-soft" />
        </div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-gold-soft">{lockLabel}</span>
        <span className="text-[10px] text-ivory/75 mt-0.5 max-w-[20ch]">
          Visible only after acceptance or photo approval
        </span>
      </div>
    );
  }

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
        sizes={sizes}
        priority={priority}
        loading={loading}
        draggable={false}
        className={`${className} select-none`}
      />
      {showCornerSeal && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-maroon-deep/55 backdrop-blur-[2px] border border-gold/30 text-[9px] font-bold uppercase tracking-[0.16em] text-ivory/90 shadow-xs"
        >
          JustShadi · Protected
        </span>
      )}
    </div>
  );
}
