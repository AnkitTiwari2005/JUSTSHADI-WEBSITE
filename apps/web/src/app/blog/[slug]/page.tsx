import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { cmsBlogPosts } from "@justshadi/db";
import { BRAND_INFO } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import { JsonLd } from "@/components/JsonLd";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!hasDatabase()) {
    return { title: "Journal Article" };
  }
  try {
    const db = getDb();
    const [post] = await db.select().from(cmsBlogPosts).where(eq(cmsBlogPosts.slug, slug)).limit(1);
    if (!post || !post.isPublished) return {};
    const title = post.seoTitle || post.title;
    const description = post.seoDescription || post.excerpt;
    return {
      title,
      description,
      alternates: { canonical: `/blog/${post.slug}` },
      openGraph: {
        type: "article",
        title,
        description,
        url: `${BRAND_INFO.siteUrl}/blog/${post.slug}`,
        publishedTime: post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined,
      },
    };
  } catch {
    return { title: "Journal Article" };
  }
}

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!hasDatabase()) notFound();

  const db = getDb();
  const [post] = await db.select().from(cmsBlogPosts).where(eq(cmsBlogPosts.slug, slug)).limit(1);
  if (!post || !post.isPublished) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: post.title,
        description: post.excerpt,
        datePublished: post.publishedAt
          ? new Date(post.publishedAt).toISOString()
          : new Date(post.createdAt).toISOString(),
        author: {
          "@type": "Organization",
          name: BRAND_INFO.legalEntity,
          url: BRAND_INFO.siteUrl,
        },
        publisher: { "@id": `${BRAND_INFO.siteUrl}/#organization` },
        mainEntityOfPage: `${BRAND_INFO.siteUrl}/blog/${post.slug}`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: BRAND_INFO.siteUrl },
          { "@type": "ListItem", position: 2, name: "Journal", item: `${BRAND_INFO.siteUrl}/blog` },
          { "@type": "ListItem", position: 3, name: post.title, item: `${BRAND_INFO.siteUrl}/blog/${post.slug}` },
        ],
      },
    ],
  };

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <JsonLd data={jsonLd} />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
        <Link href="/blog" className="text-xs font-bold text-gold-dark underline">← Back to All Guides</Link>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-deep leading-tight">{post.title}</h1>
        <p className="text-sm text-ink-muted italic border-l-2 border-gold pl-4">{post.excerpt}</p>
        <div className="bg-cream border border-maroon/12 rounded-3xl p-7 sm:p-9 space-y-4 text-base text-ink leading-relaxed whitespace-pre-line">
          {post.bodyMarkdown}
        </div>
      </article>
    </div>
  );
}
