"use client";

import React from "react";

export function StudioOverviewSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading Studio Command Overview">
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="bg-cream border border-maroon/12 rounded-2xl p-4 space-y-2.5">
            <div className="h-3 w-24 rounded bg-maroon/10" />
            <div className="h-7 w-16 rounded bg-maroon/15" />
            <div className="h-2.5 w-20 rounded bg-gold/25" />
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-cream border border-maroon/12 rounded-2xl p-5 space-y-4">
          <div className="h-5 w-48 rounded bg-maroon/15" />
          <div className="h-52 w-full rounded-xl bg-parchment/70 border border-maroon/10" />
        </div>
        <div className="lg:col-span-2 bg-cream border border-maroon/12 rounded-2xl p-5 space-y-3">
          <div className="h-5 w-36 rounded bg-maroon/15" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 w-full rounded-xl bg-parchment/70" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function StudioTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="bg-cream border border-maroon/12 rounded-2xl p-5 space-y-3 animate-pulse" aria-busy="true" aria-label="Loading records">
      <div className="flex flex-wrap gap-2 justify-between items-center pb-2 border-b border-maroon/10">
        <div className="h-9 w-64 rounded-xl bg-maroon/10" />
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-xl bg-maroon/10" />
          <div className="h-9 w-28 rounded-xl bg-maroon/10" />
        </div>
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-2.5 border-b border-maroon/8 last:border-b-0">
          <div className="w-11 h-11 rounded-xl bg-maroon/12 shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-4 w-48 rounded bg-maroon/12" />
            <div className="h-3 w-32 rounded bg-gold/25" />
          </div>
          <div className="h-6 w-20 rounded-full bg-maroon/10 hidden sm:block" />
          <div className="h-8 w-24 rounded-full bg-maroon/15" />
        </div>
      ))}
    </div>
  );
}

export function StudioKanbanSkeleton() {
  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-3 animate-pulse" aria-busy="true" aria-label="Loading Leads Pipeline">
      {Array.from({ length: 5 }).map((_, col) => (
        <div key={col} className="bg-cream border border-maroon/12 rounded-2xl p-3 space-y-3 min-h-[260px]">
          <div className="flex justify-between items-center">
            <div className="h-4 w-20 rounded bg-maroon/15" />
            <div className="h-5 w-7 rounded-full bg-gold/25" />
          </div>
          {Array.from({ length: 2 }).map((__, card) => (
            <div key={card} className="rounded-xl bg-ivory border border-maroon/10 p-3 space-y-2">
              <div className="h-3.5 w-32 rounded bg-maroon/15" />
              <div className="h-3 w-24 rounded bg-maroon/10" />
              <div className="h-6 w-full rounded bg-parchment/80" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
