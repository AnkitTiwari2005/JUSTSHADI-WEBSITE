import Link from "next/link";

/** Shown to a family member on a page whose actions only the account holder may take (the APIs refuse them too). */
export function OwnerOnlyNotice({ title, name }: { title: string; name: string }) {
  return (
    <div className="min-h-[60vh] max-w-md mx-auto px-6 py-16 text-center space-y-4">
      <h1 className="font-serif text-2xl font-bold text-maroon-deep">{title}</h1>
      <p className="text-sm text-ink-muted leading-relaxed">
        Only {name} can open this from their own login. You are helping with their profile as family.
      </p>
      <Link href="/app" className="inline-flex min-h-[46px] items-center px-7 rounded-full bg-maroon-deep text-ivory text-sm font-bold">
        Back to matches
      </Link>
    </div>
  );
}
