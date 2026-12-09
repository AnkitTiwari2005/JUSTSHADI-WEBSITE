import React from "react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 bg-ivory min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-lg text-center space-y-5 bg-cream border border-gold/40 rounded-3xl p-10 shadow-card">
        <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">404 · Page Not Found</div>
        <h1 className="font-serif text-4xl font-bold text-maroon-deep">We could not find that page</h1>
        <p className="text-sm text-ink-muted">Explore verified matches, Swipe Discovery, or free 36-Guna Kundli tools instead.</p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href="/" className="px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold">Go to Homepage</Link>
          <Link href="/search" className="px-5 py-2.5 rounded-full bg-ivory-deep text-maroon-deep text-xs font-bold">Search Matches</Link>
        </div>
      </div>
    </div>
  );
}
