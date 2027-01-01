import React from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { getSiteRuntimeData } from "@/lib/profile-service";
import { Bi } from "@/components/Bilingual";

export const revalidate = 120;

export const metadata = {
  title: "JustShadi Journal | Matrimony, Kundli & Family Guides",
  description: "Articles on 36-Guna Ashtakoot matching, Gotra compatibility, Family Mode & DPDP 2023 safety.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage() {
  const site = await getSiteRuntimeData();

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 shadow-lift space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft inline-flex items-center gap-1.5">
            <BookOpen className="w-4 h-4" /> <Bi en="Family Insights & Vedic Guides" hi="पारिवारिक मार्गदर्शन व वैदिक लेख" />
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white"><Bi en="The JustShadi Journal" hi="JustShadi ज्ञान पत्रिका" /></h1>
          <p className="text-sm text-ivory/85 max-w-2xl">
            <Bi en="Practical guidance for families from our matchmaking and Jyotish desk." hi="हमारे मैचमेकिंग व ज्योतिष केंद्र की ओर से परिवारों हेतु उपयोगी मार्गदर्शन।" />
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {site.posts.map((post) => (
            <Link
              key={post.slug}
              href={`/blog/${post.slug}`}
              className="bg-cream border border-gold/35 rounded-3xl p-6 shadow-card hover:border-maroon flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-gold-dark">
                  {post.publishedAt ? new Date(post.publishedAt).toISOString().slice(0, 10) : "Editorial"}
                </div>
                <h2 className="font-serif text-2xl font-bold text-maroon-deep">{post.title}</h2>
                <p className="text-xs text-ink-muted leading-relaxed">{post.excerpt}</p>
              </div>
              <span className="text-xs font-bold text-maroon-deep underline"><Bi en="Read full guide →" hi="पूरा लेख पढ़ें →" /></span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
