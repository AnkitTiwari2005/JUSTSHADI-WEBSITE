import React from "react";

/** Shown the instant a section is opened, while the server prepares it. */
export function PageSkeleton({ cards = 6, label = "Loading" }: { cards?: number; label?: string }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 space-y-5" role="status" aria-label={label} aria-busy="true">
      <div className="space-y-2.5">
        <div className="js-skel h-8 w-2/3 sm:w-1/3 rounded-xl" />
        <div className="js-skel h-4 w-full sm:w-1/2 rounded-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="rounded-3xl border border-gold/30 bg-cream p-4 space-y-3">
            <div className="js-skel h-32 rounded-2xl" />
            <div className="js-skel h-4 w-3/4 rounded-lg" />
            <div className="js-skel h-4 w-1/2 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}
