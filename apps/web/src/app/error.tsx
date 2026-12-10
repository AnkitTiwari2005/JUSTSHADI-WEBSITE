"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function AppErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-[70vh] bg-ivory flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full rounded-3xl border border-maroon/15 bg-cream p-8 text-center shadow-sm space-y-4">
        <span className="inline-flex w-12 h-12 rounded-2xl bg-maroon/10 text-maroon items-center justify-center">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </span>
        <h1 className="font-serif text-2xl font-bold text-maroon-deep">We paused to protect this page</h1>
        <p className="text-sm text-ink/75 leading-relaxed">
          An unexpected view issue occurred. Your profile & privacy settings remain safe. Try refreshing or contact our Rohini concierge at{" "}
          <span className="font-semibold text-maroon-deep">011-41424098</span>.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-maroon-deep text-white text-xs font-semibold hover:bg-maroon transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Page
          </button>
          <Link
            href="/"
            className="inline-flex items-center px-5 py-2.5 rounded-full border border-maroon/20 text-xs font-semibold text-maroon-deep hover:bg-ivory transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
