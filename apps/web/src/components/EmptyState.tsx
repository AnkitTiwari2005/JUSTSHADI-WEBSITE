import React from "react";
import Link from "next/link";

/** One designed empty screen for the member area: what belongs here, what to do next. */
export function EmptyState({
  icon,
  title,
  body,
  steps,
  primary,
  secondary,
  framed = true,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  steps?: string[];
  primary?: { href: string; label: string };
  secondary?: { href: string; label: string };
  framed?: boolean;
}) {
  return (
    <div className={`text-center px-6 py-10 ${framed ? "bg-cream border border-gold/35 rounded-3xl shadow-card" : ""}`}>
      <div className="mx-auto w-20 h-24 rounded-t-full rounded-b-xl border border-gold/55 bg-gradient-to-b from-white to-ivory flex items-center justify-center text-gold-dark shadow-sm">
        {icon}
      </div>
      <h2 className="font-serif text-2xl font-bold text-maroon-deep mt-4">{title}</h2>
      <p className="text-sm text-ink-muted mt-1.5 max-w-md mx-auto leading-relaxed">{body}</p>
      {steps && (
        <ol className="mt-5 grid gap-2.5 sm:grid-cols-3 max-w-2xl mx-auto text-left text-xs">
          {steps.map((s, i) => (
            <li key={s} className="flex gap-2.5 items-start rounded-2xl border border-maroon/10 bg-white p-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-maroon-deep text-gold-soft font-bold flex items-center justify-center">{i + 1}</span>
              <span className="text-ink leading-snug">{s}</span>
            </li>
          ))}
        </ol>
      )}
      {(primary || secondary) && (
        <div className="mt-5 flex flex-wrap justify-center gap-2.5 text-xs font-bold">
          {primary && (
            <Link href={primary.href} className="min-h-[42px] px-6 rounded-full bg-maroon-deep text-ivory inline-flex items-center">
              {primary.label}
            </Link>
          )}
          {secondary && (
            <Link href={secondary.href} className="min-h-[42px] px-6 rounded-full border border-maroon/25 bg-white text-maroon-deep inline-flex items-center">
              {secondary.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
