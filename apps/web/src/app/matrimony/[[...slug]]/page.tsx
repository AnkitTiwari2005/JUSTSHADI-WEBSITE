import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COMMUNITY_CANONICAL_MAP, MATRIMONY_DIRECTORIES, findDirectoryBySlugPath } from "@justshadi/shared";
import { getSessionContext } from "@/lib/auth";
import { getDirectoryProfiles, getSeoDirectoryOverride } from "@/lib/profile-service";
import { toGuestCard, toMemberCard } from "@/lib/profile-cards";
import { ProfileCard } from "@/components/ProfileCard";
import { JsonLd } from "@/components/JsonLd";
import { ShieldCheck } from "lucide-react";

type ParamsPromise = Promise<{ slug?: string[] }>;

export async function generateStaticParams() {
  return MATRIMONY_DIRECTORIES.map((d) => ({
    slug: d.path === "/matrimony" ? [] : d.path.replace(/^\/matrimony\//, "").split("/"),
  }));
}

export async function generateMetadata({ params }: { params: ParamsPromise }): Promise<Metadata> {
  const { slug = [] } = await params;
  const dir = findDirectoryBySlugPath(slug);
  if (!dir) return {};
  const override = await getSeoDirectoryOverride(dir.path);
  const title = override?.seoTitle || dir.seoTitle;
  const description = override?.seoDescription || dir.seoDescription;
  return {
    title: title.includes("JustShadi") ? { absolute: title } : title,
    description,
    alternates: {
      canonical: dir.canonicalPath ?? dir.path,
    },
    openGraph: {
      title,
      description,
      url: dir.path,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function MatrimonyDirectoryPage({ params }: { params: ParamsPromise }) {
  const { slug = [] } = await params;
  const dir = findDirectoryBySlugPath(slug);
  if (!dir) notFound();

  const siblingPages = MATRIMONY_DIRECTORIES.filter(
    (d) => !d.isHub && (dir.group === "hub" || d.group === dir.group)
  );

  const ctx = await getSessionContext();
  const all = await getDirectoryProfiles({ viewerUserId: ctx?.effectiveUserId ?? null });
  const fp = dir.filterPatch;
  const matching = dir.isHub
    ? all
    : all.filter((p) => {
        if (fp.religion && p.raw.religion.toLowerCase() !== fp.religion.toLowerCase()) return false;
        if (fp.community) {
          const allowed = new Set(fp.community.map((c) => COMMUNITY_CANONICAL_MAP[c] ?? c));
          const candComm = COMMUNITY_CANONICAL_MAP[p.raw.communitySlug] ?? p.raw.communitySlug;
          if (!allowed.has(candComm)) return false;
        }
        if (fp.motherTongue && (p.raw.motherTongue ?? "").toLowerCase() !== fp.motherTongue.toLowerCase()) return false;
        if (fp.metroCluster && p.raw.metroCluster !== fp.metroCluster) return false;
        if (fp.state && (p.raw.stateSlug ?? "").toLowerCase() !== fp.state.toLowerCase()) return false;
        if (fp.nriCountry && p.raw.countryCode.toUpperCase() !== fp.nriCountry.toUpperCase()) return false;
        if (fp.professionSector) {
          const want = fp.professionSector.toLowerCase();
          const got = (p.raw.professionSector ?? "").toLowerCase();
          if (got !== want && !got.startsWith(want) && !want.startsWith(got)) return false;
        }
        if (fp.maritalStatus && !fp.maritalStatus.includes(p.raw.maritalStatus)) return false;
        if (fp.differentlyAbled && p.raw.physicalStatus === "standard") return false;
        if (fp.minAge && p.age < fp.minAge) return false;
        if (fp.manglikOnly && p.raw.manglikStatus === "non_manglik") return false;
        if (fp.vegetarianOnly && !["pure_veg", "jain", "no_onion_garlic"].includes(p.raw.diet ?? "")) return false;
        if (fp.eliteOnly && !p.isElite) return false;
        return true;
      });

  // These listings are themselves a statement about the member (previous marriage, disability). Showing names on them to
  // anonymous visitors would disclose exactly what the guest card leaves out, so the cards are for signed-in members.
  const signInToViewCards = !ctx && Boolean(fp.maritalStatus || fp.differentlyAbled);

  const baseUrl = "https://justshadi.in";
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
      { "@type": "ListItem", position: 2, name: "Matrimony Directory", item: `${baseUrl}/matrimony` },
      ...(dir.path !== "/matrimony"
        ? [{ "@type": "ListItem", position: 3, name: dir.label, item: `${baseUrl}${dir.path}` }]
        : []),
    ],
  };

  const faqs = [
    {
      q: `How are ${dir.label} profiles verified on JustShadi?`,
      a: `Every member inside ${dir.label} verifies their Indian mobile via OTP and submits government ID documents checked by our Rohini desk before receiving the Blue-Shield badge.`,
    },
    {
      q: `Can I exclude my Own and Maternal Gotra when searching ${dir.label}?`,
      a: `Yes. JustShadi's 6-Matrix Match Engine enforces Own Gotra and Maternal Gotra exclusion cleanly across both Search filters and the Swipe Deck.`,
    },
    {
      q: `Can families check 36-Guna Kundli and co-manage accounts together?`,
      a: `Yes. Parents can link via Family Mode with their own login and run unlimited unlocked 36-Guna Ashtakoot, 10-Porutham, and Manglik checks on any ${dir.label} match.`,
    },
    {
      q: `Are names, photos, and mobile numbers kept private?`,
      a: `Others see only your first initial and surname. Portrait uploads are stripped of EXIF GPS data and watermarked; employers and phone numbers stay masked until mutual interest consent.`,
    },
  ];

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <div className="py-10 sm:py-14 bg-ivory min-h-[82vh]">
      <JsonLd data={breadcrumbLd} />
      <JsonLd data={faqSchema} />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Editorial Directory Banner */}
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 space-y-5 shadow-lift">
          <div className="flex flex-wrap items-center gap-2 text-xs text-gold-soft font-bold uppercase tracking-widest">
            <ShieldCheck className="w-4 h-4 text-gold-soft" />
            <span>JustShadi Directory · {dir.group.toUpperCase()}</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white leading-tight">{dir.label}</h1>
          <p className="text-sm sm:text-base text-ivory/85 max-w-2xl leading-relaxed">
            {dir.seoDescription} Every listing below runs directly through our verified filter engine with Gotra exclusion and watermarked portraits active.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link data-guest-only
              href="/register"
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-gold text-maroon-deep font-bold text-xs inline-flex items-center hover:bg-gold-soft transition-colors"
            >
              Register Free for {dir.label}
            </Link>
            <Link data-member-only href="/app" className="min-h-[44px] px-6 py-2.5 rounded-full bg-gold text-maroon-deep font-bold text-xs inline-flex items-center hover:bg-gold-soft transition-colors">
              See Your Matches →
            </Link>
            <Link
              href="/search"
              className="min-h-[44px] px-5 py-2.5 rounded-full border border-ivory/35 text-ivory font-semibold text-xs inline-flex items-center hover:border-gold"
            >
              Refine with 6-Matrix Filters →
            </Link>
          </div>
        </div>

        {/* Matched Profiles or Honest Specialist Intake */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">
              {signInToViewCards
                ? `${dir.label} Profiles`
                : dir.isHub
                ? "Curated Cross-Community Sample Profiles"
                : `${matching.length} Matching Verified Profile${matching.length === 1 ? "" : "s"} in ${dir.label}`}
            </h2>
            <span className="text-xs text-ink-muted">Live verified filter · Privacy-gated details</span>
          </div>

          {signInToViewCards ? (
            <div className="bg-cream border border-gold/45 rounded-3xl p-8 space-y-3 shadow-card">
              <h3 className="font-serif text-2xl font-bold text-maroon-deep">Sign in to view these profiles</h3>
              <p className="text-sm text-ink-muted max-w-2xl leading-relaxed">
                To protect members&apos; privacy, profiles in this category are shown only to signed-in members.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href="/register" className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold hover:bg-maroon">
                  Register Free →
                </Link>
                <Link href={`/login?next=${encodeURIComponent(dir.path)}`} className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full border border-maroon/25 text-maroon-deep text-xs font-bold">
                  Sign In
                </Link>
              </div>
            </div>
          ) : matching.length === 0 ? (
            <div className="bg-cream border border-gold/45 rounded-3xl p-8 space-y-3 shadow-card">
              <h3 className="font-serif text-2xl font-bold text-maroon-deep">
                Category Expanding — Confidential Offline Desk Available
              </h3>
              <p className="text-sm text-ink-muted max-w-2xl leading-relaxed">
                Our Rohini matchmaking desk actively maintains confidential offline families across specialist Indian and NRI circles. Register free or book a personal call to receive curated {dir.label} profiles.
              </p>
              <Link
                href="/services/personalised-matchmaking"
                className="min-h-[44px] inline-flex items-center px-6 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold hover:bg-maroon"
              >
                Request Custom Shortlist →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* ProfileCard is a client component: everything passed here is serialised into the page payload.
                  Both are whitelisted card shapes (lib/profile-cards.ts), capped in number. */}
              {(ctx ? matching.slice(0, 48).map(toMemberCard) : matching.slice(0, 12).map(toGuestCard)).map((p) => (
                <ProfileCard key={p.userId} profile={p} signedIn={Boolean(ctx)} />
              ))}
            </div>
          )}
        </section>

        {/* Directory FAQ Accordion */}
        <section className="bg-cream border border-gold/35 rounded-3xl p-6 sm:p-8 shadow-card space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-bold text-maroon-deep">
              Frequently Asked About {dir.label}
            </h2>
            <Link
              href="/contact"
              className="text-xs font-bold text-gold-dark underline hover:text-maroon-deep"
            >
              Get {dir.label} matches by phone →
            </Link>
          </div>
          <div className="divide-y divide-maroon/10">
            {faqs.map((item) => (
              <details key={item.q} className="group py-3">
                <summary className="cursor-pointer font-semibold text-sm text-maroon-deep flex items-center justify-between gap-4 list-none">
                  <span>{item.q}</span>
                  <span className="text-gold-dark text-lg leading-none group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2 text-xs sm:text-sm text-ink-muted leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Cross-Navigation Directory Matrix */}
        <section className="pt-8 border-t border-maroon/12 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">
              Explore {dir.group === "hub" ? `All ${siblingPages.length} Specialty Portals` : `Related ${dir.group} Portals`}
            </h2>
            <Link href="/matrimony" className="text-xs font-bold text-gold-dark underline">
              All 86 Portals →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
            {siblingPages.map((s) => (
              <Link
                key={s.path}
                href={s.path}
                className={`min-h-[44px] px-3 py-2.5 rounded-xl border flex items-center justify-between gap-1 transition-colors ${
                  s.path === dir.path
                    ? "bg-maroon-deep text-ivory border-maroon-deep font-bold"
                    : "bg-cream border-maroon/10 text-ink hover:border-gold"
                }`}
              >
                <span className="truncate">{s.label}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
