"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ShowcaseMediaConfig } from "@justshadi/db";
import { RevealInView } from "@/components/ReactBitsMotion";
import { RoyalToranArchBanner, SacredWeddingRingsEmblem } from "@/components/BespokeSvgElements";
import { useLanguage } from "@/components/LanguageContext";

export function ShowcaseBottomSection({
  showcaseMedia,
  signedIn,
}: {
  showcaseMedia?: ShowcaseMediaConfig | null;
  signedIn: boolean;
}) {
  const { lang } = useLanguage();
  const isHi = lang === "hi";
  const hasActiveVideo = Boolean(showcaseMedia?.type === "video" && showcaseMedia.videoBlobKey);
  const versionParam = showcaseMedia?.updatedAt ? `&v=${encodeURIComponent(showcaseMedia.updatedAt)}` : "";
  const videoSrc = hasActiveVideo ? `/api/public/showcase-video?${versionParam.replace(/^&/, "")}` : "";
  const posterSrc =
    hasActiveVideo && showcaseMedia?.posterBlobKey
      ? `/api/public/showcase-video?poster=1${versionParam}`
      : "/images/story-haveli-couple.webp";
  const videoRef = useRef<HTMLVideoElement>(null);

  // Play only while the video is on screen, so visitors who never scroll this far do not download it.
  useEffect(() => {
    const video = videoRef.current;
    if (!video || typeof IntersectionObserver === "undefined") return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Browsers only start a silent video by themselves. The controls let the visitor turn sound on.
    video.muted = true;
    let ownPause = false;
    let stoppedByVisitor = false;
    const onPause = () => {
      if (!ownPause) stoppedByVisitor = true;
      ownPause = false;
    };
    const onPlay = () => {
      stoppedByVisitor = false;
    };
    video.addEventListener("pause", onPause);
    video.addEventListener("play", onPlay);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          if (!stoppedByVisitor) video.play().catch(() => {});
        } else if (!video.paused) {
          ownPause = true;
          video.pause();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.removeEventListener("pause", onPause);
      video.removeEventListener("play", onPlay);
    };
  }, [videoSrc]);

  return (
    <section className="pt-8 pb-14 sm:pt-10 sm:pb-16 bg-ivory border-t border-maroon/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <RoyalToranArchBanner />
        <RevealInView className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-10 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 relative aspect-[16/10] rounded-2xl overflow-hidden border border-gold/45 shadow-sm bg-ivory-deep">
            {hasActiveVideo && videoSrc ? (
              <video
                ref={videoRef}
                src={videoSrc}
                poster={posterSrc}
                controls
                loop
                muted
                playsInline
                preload="none"
                aria-label={
                  isHi
                    ? "JustShadi परिवारों की शुभ विवाह झलकियाँ"
                    : "JustShadi verified family matrimony showcase video"
                }
                className="w-full h-full object-cover"
              />
            ) : (
              <Image
                src="/images/story-haveli-couple.webp"
                alt={
                  isHi
                    ? "राजस्थानी हवेली के मेहराबों के नीचे मुस्कुराता हुआ नवविवाहित भारतीय जोड़ा"
                    : "Happy newlywed Indian couple in silk attire laughing beneath carved Rajasthani sandstone arches"
                }
                fill
                sizes="(max-width: 1024px) 92vw, 560px"
                className="object-cover object-top"
              />
            )}
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-widest text-gold-dark">
              <SacredWeddingRingsEmblem size={28} />
              <span>{isHi ? "सफल पारिवारिक विवाह · सन् 2005 से" : "Blessed Family Unions · Since 2005"}</span>
            </div>
            <h2
              className={`editorial-heading font-serif font-semibold text-maroon-deep leading-tight ${
                isHi ? "font-dev text-2xl sm:text-4xl" : "text-3xl sm:text-4xl"
              }`}
            >
              {isHi ? (
                <>
                  सच्चे परिवार। प्रमाणित परिचय।{" "}
                  <span className="text-gold-dark not-italic">आजीवन सामंजस्य।</span>
                </>
              ) : (
                <>
                  Real families. Verified introductions.{" "}
                  <span className="italic text-gold-dark">Lifelong harmony.</span>
                </>
              )}
            </h2>
            <blockquote className="editorial-prose text-[15px] sm:text-base text-ink-muted leading-relaxed border-l-[3px] border-saffron pl-4">
              {isHi
                ? "“मामा-गोत्र फिल्टर सही से लगाने से लेकर पीतमपुरा में पंडित जी के साथ 29/36 अष्टकूट मिलान तक, पहले दिन से दोनों परिवारों ने पूरा भरोसा और सम्मान महसूस किया।”"
                : "“From setting Mama-Gotra filters cleanly to checking a 29/36 Ashtakoot Milan with Pandit Ji in Pitampura, both families felt calm and respected from day one.”"}
            </blockquote>
            <div className="text-[13px] font-semibold text-maroon-deep">
              {isHi
                ? "केवल लिखित पारिवारिक सहमति के साथ प्रकाशित · रोहिणी व दक्षिण दिल्ली परिवार"
                : "Published only with signed couple release · Rohini & South Delhi families"}
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/success-stories"
                className="btn-3d btn-shimmer active:scale-[0.98] min-h-[44px] px-6 py-2.5 rounded-full bg-gradient-to-b from-maroon to-maroon-deep text-ivory text-[13px] font-bold inline-flex items-center gap-2 transition-all"
              >
                {isHi ? "सफल जोड़ों की कहानियाँ देखें →" : "Explore Verified Couple Stories →"}
              </Link>
              <Link
                data-guest-only
                href="/register"
                className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-ivory border border-gold/45 text-maroon-deep text-[13px] font-bold inline-flex items-center shadow-sm hover:border-gold transition-all"
              >
                {isHi ? "अपनी पारिवारिक खोज शुरू करें" : "Begin Your Family Story"}
              </Link>
              <Link
                data-member-only
                href={signedIn ? "/app" : "/app"}
                className="active:scale-[0.98] min-h-[44px] px-5 py-2.5 rounded-full bg-ivory border border-gold/45 text-maroon-deep text-[13px] font-bold inline-flex items-center shadow-sm hover:border-gold transition-all"
              >
                {isHi ? "अपने रिश्ते खोलें →" : "Open Your Matches →"}
              </Link>
            </div>
          </div>
        </RevealInView>
      </div>
    </section>
  );
}
