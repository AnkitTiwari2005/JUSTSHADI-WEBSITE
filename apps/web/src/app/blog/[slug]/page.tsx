import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { cmsBlogPosts } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!hasDatabase()) notFound();

  const db = getDb();
  const [post] = await db.select().from(cmsBlogPosts).where(eq(cmsBlogPosts.slug, slug)).limit(1);
  if (!post || !post.isPublished) notFound();

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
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
