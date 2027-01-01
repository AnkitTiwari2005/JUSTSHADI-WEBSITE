"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useMotionValue, useTransform, AnimatePresence } from "motion/react";
import {
  Heart,
  X,
  RotateCcw,
  MapPin,
  Briefcase,
  GraduationCap,
  Utensils,
  Info,
  Lock,
} from "lucide-react";
import { getDisplayMatchScore } from "@/lib/demo-profiles";
import type { ProfileCardData } from "@/lib/profile-cards";
import { MagnetWrapper } from "@/components/ReactBitsMotion";
import { ProtectedPortrait } from "@/components/ProtectedPortrait";
import { useShortlist } from "@/components/ShortlistContext";
import { useToast } from "@/components/ToastProvider";
import {
  BlueShieldHeritageBadge,
  MandapCrestLogo,
} from "@/components/BespokeSvgElements";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";

interface SwipeActionRecord {
  profile: ProfileCardData;
  action: "RIGHT_LIKE" | "LEFT_PASS";
}

export function SwipeDeck({
  profiles,
  signedIn = false,
  isStaff = false,
}: {
  profiles: ProfileCardData[];
  signedIn?: boolean;
  isStaff?: boolean;
}) {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const sw = EXTRA_UI_DICT[lang].swipe;
  const { addProfile, removeProfile } = useShortlist();
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<SwipeActionRecord[]>([]);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [stagePrompt, setStagePrompt] = useState<"none" | "stage2" | "done">("none");
  const [syncNotice, setSyncNotice] = useState("");

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 0, 220], [-9, 0, 9]);
  const rightStampOpacity = useTransform(x, [25, 110], [0, 1]);
  const leftStampOpacity = useTransform(x, [-110, -25], [1, 0]);

  const current = profiles[index];
  const nextProfile = profiles[index + 1];

  async function act(action: "RIGHT_LIKE" | "LEFT_PASS") {
    if (!current) return;
    if (action === "RIGHT_LIKE" && stagePrompt === "none" && signedIn) {
      setStagePrompt("stage2");
    }
    const targetId = current.userId;
    const prevIndex = index;

    setHistory((prev) => [...prev, { profile: current, action }]);
    setIndex((i) => i + 1);
    x.set(0);
    setShowBreakdown(false);
    if (action === "RIGHT_LIKE" && !isStaff) {
      addProfile(current, !signedIn);
    }
    if (isStaff) {
      setSyncNotice("Staff preview mode — cards advance cleanly without saving member interests.");
      return;
    }

    try {
      const r = await fetch("/api/app/swipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId, action }),
      });
      if (r.status === 401) {
        if (action === "RIGHT_LIKE") {
          toast.success(`Saved ${current.displayName} to your Shortlist drawer!`);
        }
        setSyncNotice("Saved to Shortlist locally — sign in free to send formal Interests & sync.");
        return;
      }
      const json = (await r.json().catch(() => ({}))) as { error?: string; quotaBlocked?: boolean; interestSent?: boolean };
      if (!r.ok) {
        setHistory((prev) => prev.slice(0, -1));
        setIndex(prevIndex);
        toast.error(json.error ?? "Could not save swipe. Please try again.");
        return;
      }
      if (action === "RIGHT_LIKE") {
        if (json.quotaBlocked) {
          toast.warning("Added to Shortlist! Monthly outreach limit reached — upgrade for more Interests.");
          setSyncNotice("Shortlisted (monthly Interest cap reached).");
        } else {
          toast.success(json.interestSent ? "Interest sent & added to shortlist." : "Shortlisted!");
          setSyncNotice("Interest saved to your account & shortlist.");
        }
      }
    } catch {
      if (signedIn) {
        setHistory((prev) => prev.slice(0, -1));
        setIndex(prevIndex);
        toast.error("Network error saving swipe.");
      }
    }
  }

  async function undoLast() {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    // For signed-in members the server decides: it also withdraws the interest, shortlist entry and notification, and
    // refuses once the other person has responded. Only step back on screen when it agrees.
    if (!isStaff && signedIn) {
      try {
        const r = await fetch("/api/app/swipe/undo", { method: "POST" });
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        if (!r.ok) {
          toast.error(j.error ?? "Could not undo that swipe.");
          return;
        }
        toast.info("Last swipe undone.");
      } catch {
        toast.error("Could not undo that swipe. Check your connection.");
        return;
      }
    }
    if (last?.action === "RIGHT_LIKE" && !isStaff) {
      removeProfile(last.profile.userId);
    }
    setHistory((prev) => prev.slice(0, -1));
    setIndex((i) => Math.max(0, i - 1));
    x.set(0);
    setShowBreakdown(false);
  }

  const keyActionsRef = useRef({ act, undoLast });
  keyActionsRef.current = { act, undoLast };

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === "ArrowRight") void keyActionsRef.current.act("RIGHT_LIKE");
      if (e.key === "ArrowLeft") void keyActionsRef.current.act("LEFT_PASS");
      if (e.key.toLowerCase() === "z") void keyActionsRef.current.undoLast();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current?.userId]);

  if (!current) {
    return (
      <motion.div
        initial={{ opacity: 0.7, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-cream border border-gold/40 rounded-3xl p-8 text-center max-w-lg mx-auto shadow-lift"
      >
        <MandapCrestLogo size={54} className="mx-auto mb-3" />
        <h3 className="font-serif text-3xl font-semibold text-maroon-deep">{sw.doneHeading}</h3>
        <p className="text-sm text-ink-muted mt-2 mb-6">
          {sw.doneSubtitle} ({history.filter((h) => h.action === "RIGHT_LIKE").length} ♥ ·{" "}
          {history.filter((h) => h.action === "LEFT_PASS").length} ✕)
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setHistory([]);
              x.set(0);
            }}
            className="min-h-[44px] px-6 py-2.5 rounded-full bg-maroon-deep text-ivory font-semibold text-sm hover:bg-maroon"
          >
            {sw.undoBtn}
          </button>
          <Link
            href={isStaff ? "/studio" : signedIn ? "/app" : "/register"}
            className="min-h-[44px] px-6 py-2.5 rounded-full border border-maroon/25 text-maroon-deep font-semibold text-sm flex items-center"
          >
            {sw.searchBtn}
          </Link>
        </div>
      </motion.div>
    );
  }

  const score = getDisplayMatchScore(current, signedIn);

  return (
    <div className="max-w-[660px] mx-auto relative">
      {/* Contextual Progressive Stage 2 Nudge Banner */}
      <AnimatePresence>
        {stagePrompt === "stage2" && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-3 rounded-2xl bg-ivory-deep border border-gold/55 p-3.5 flex items-start justify-between gap-3 shadow-card"
          >
            <div className="text-xs text-ink leading-relaxed">
              <strong className="text-maroon-deep block mb-0.5">Quick 20s Boost · Stage 2 Progressive Check</strong>
              Interest saved! Adding <strong>1 verified portrait + education details</strong> boosts family reply rates before formal requests.
            </div>
            <button
              type="button"
              onClick={() => setStagePrompt("done")}
              className="min-h-[34px] px-3 py-1 rounded-xl bg-maroon-deep text-ivory text-xs font-semibold shrink-0"
            >
              Got it
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Next-Card Depth Layer */}
      <div className="relative">
        {nextProfile && (
          <div
            aria-hidden="true"
            className="hidden sm:block absolute inset-x-4 -bottom-2.5 h-full rounded-3xl bg-ivory-deep border border-maroon/12 shadow-card pointer-events-none scale-[0.98]"
          />
        )}

        {/* Active Spring Draggable Card (Horizontal Editorial Split on >=sm) */}
        <AnimatePresence mode="wait">
          <motion.article
            key={current.userId}
            style={{ x, rotate }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.7}
            onDragEnd={(_, info) => {
              if (info.offset.x > 105 || info.velocity.x > 450) {
                act("RIGHT_LIKE");
              } else if (info.offset.x < -105 || info.velocity.x < -450) {
                act("LEFT_PASS");
              }
            }}
            initial={{ opacity: 0.75, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="relative bg-cream border border-gold/45 rounded-3xl overflow-hidden shadow-lift select-none touch-pan-y cursor-grab active:cursor-grabbing grid grid-cols-1 sm:grid-cols-12"
          >
            {/* Interpolated Drag Stamps */}
            <motion.div
              style={{ opacity: rightStampOpacity }}
              className="pointer-events-none absolute top-4 left-4 z-30 px-3.5 py-1.5 rounded-full bg-emerald-700 text-white font-bold text-xs tracking-widest shadow-lg border border-white/40"
            >
              {sw.passRight}
            </motion.div>
            <motion.div
              style={{ opacity: leftStampOpacity }}
              className="pointer-events-none absolute top-4 right-4 z-30 px-3.5 py-1.5 rounded-full bg-rose-700 text-white font-bold text-xs tracking-widest shadow-lg border border-white/40"
            >
              {sw.passLeft}
            </motion.div>

            {/* Unobstructed Studio Portrait Column */}
            <div className="relative sm:col-span-5 h-60 sm:h-auto sm:min-h-[385px] bg-ivory-deep overflow-hidden">
              <ProtectedPortrait
                src={current.photoUrl}
                alt={`${current.displayName} studio portrait`}
                sizes="(max-width: 640px) 92vw, 280px"
                locked={current.photoAccessGranted === false}
                signedIn={signedIn}
                photoVisibility={current.photoVisibility}
                showCornerSeal={false}
                className="object-cover object-top pointer-events-none"
              />
              <div className="absolute inset-x-0 top-3 z-20 px-3 flex items-center justify-between gap-2 pointer-events-none">
                <span className="px-2.5 py-0.5 rounded-full bg-maroon-deep/85 backdrop-blur-md border border-gold/40 text-gold-soft text-[11px] font-bold uppercase tracking-wider tabular-nums">
                  {index + 1} / {profiles.length} · {sw.watermarked}
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-maroon-deep/65 to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-medium text-ivory/95">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-gold-soft" /> {sw.contactsPrivate}
                </span>
                <span className="tabular-nums">{current.age} {sw.yrs} · {current.heightLabel}</span>
              </div>
            </div>

            {/* Clean Metadata & Action Dock Column */}
            <div className="sm:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                {/* Identity Header — Zero face overlay */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-serif text-2xl font-semibold text-maroon-deep leading-none">{current.displayName}</h3>
                      {current.blueShieldVerified && (
                        <span className="js-seal-sheen relative overflow-hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-ivory-deep border border-gold/50 text-maroon-deep text-[11px] font-bold">
                          <BlueShieldHeritageBadge size={12} /> Blue-Shield
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-ink-muted mt-1 tabular-nums truncate">
                      {[current.weightLabel, current.communityLabel].filter(Boolean).join(" · ")} · Gotra: {current.ownGotra}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-expanded={showBreakdown}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowBreakdown((b) => !b);
                    }}
                    className="px-2.5 py-1 rounded-full bg-maroon-deep text-gold-soft font-bold text-[11px] inline-flex items-center gap-1 shadow-xs hover:bg-maroon shrink-0"
                  >
                    <span className="tabular-nums">{score}% Fit</span>
                    <Info className="w-3 h-3" />
                  </button>
                </div>

                {/* Spec Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px] text-ink border-y border-maroon/10 py-2.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                    <span className="truncate">{current.cityLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Utensils className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                    <span className="truncate">{current.dietLabel} · {current.manglikLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GraduationCap className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                    <span className="truncate">{current.educationLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Briefcase className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                    <span className="truncate">{current.professionLabel}</span>
                  </div>
                </div>

                {current.prompts[0] && (
                  <div className="px-3 py-2 rounded-xl bg-ivory border border-maroon/10">
                    <div className="text-[10px] uppercase tracking-wider text-gold-dark font-bold truncate">{current.prompts[0].q}</div>
                    <p className="text-xs text-ink mt-0.5 font-serif italic line-clamp-2">&ldquo;{current.prompts[0].a}&rdquo;</p>
                  </div>
                )}

                {current.match && current.match.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {current.match.highlights.slice(0, 3).map((h) => (
                      <span key={h} className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10.5px] font-semibold">
                        ✓ {h}
                      </span>
                    ))}
                  </div>
                )}

                {/* Smooth Animated 6-Matrix Breakdown */}
                <AnimatePresence initial={false}>
                  {showBreakdown && current.match && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="p-2.5 rounded-xl bg-ivory-deep border border-gold/45 space-y-1.5 text-[11px]"
                    >
                      <div className="font-bold text-maroon-deep uppercase tracking-wider flex items-center justify-between">
                        <span>{sw.fitTitle}</span>
                        <span className="tabular-nums">{score}/100</span>
                      </div>
                      {[
                        [sw.matrices[0], current.match.matrixScores.cultural],
                        [sw.matrices[1], current.match.matrixScores.physical],
                        [sw.matrices[2], current.match.matrixScores.geography],
                        [sw.matrices[3], current.match.matrixScores.career],
                        [sw.matrices[4], current.match.matrixScores.lifestyle],
                        [sw.matrices[5], current.match.matrixScores.familyAstro],
                      ].map(([lbl, val]) => (
                        <div key={String(lbl)}>
                          <div className="flex justify-between font-medium">
                            <span>{lbl}</span>
                            <span className="tabular-nums font-bold">{val}/100</span>
                          </div>
                          <div className="h-1 rounded-full bg-maroon/10 overflow-hidden mt-0.5">
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: Math.max(0, Math.min(1, Number(val ?? 0) / 100)) }}
                              transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
                              style={{ transformOrigin: "left" }}
                              className="h-full w-full bg-maroon-deep rounded-full"
                            />
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Sync Notice & Magnetic Action Dock */}
              <div className="space-y-2 pt-1" onPointerDown={(e) => e.stopPropagation()}>
                {syncNotice && (
                  <div className="text-[11px] text-center text-maroon-deep font-semibold">
                    {syncNotice}{" "}
                    {!signedIn && !isStaff && (
                      <Link href="/register" className="underline text-gold-dark">Register Free</Link>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] text-ink-muted hidden sm:inline">{sw.dragHint}</span>
                  <div className="flex items-center justify-center gap-3 mx-auto sm:mx-0">
                    <MagnetWrapper strength={5}>
                      <button
                        type="button"
                        aria-label="Pass left"
                        onClick={() => act("LEFT_PASS")}
                        className="w-11 h-11 rounded-full border-2 border-rose-200 bg-white text-rose-700 flex items-center justify-center hover:bg-rose-50 transition-colors shadow-sm"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </MagnetWrapper>
                    <button
                      type="button"
                      aria-label="Undo last swipe"
                      disabled={history.length === 0}
                      onClick={undoLast}
                      className="w-10 h-10 rounded-full border border-gold/45 bg-ivory text-ink-muted flex items-center justify-center hover:text-maroon-deep disabled:opacity-40"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <MagnetWrapper strength={5}>
                      <button
                        type="button"
                        aria-label="Send interest right"
                        onClick={() => act("RIGHT_LIKE")}
                        className="w-11 h-11 rounded-full border-2 border-gold bg-maroon-deep text-gold-soft flex items-center justify-center hover:bg-maroon transition-colors shadow-gold"
                      >
                        <Heart className="w-5 h-5 fill-current" />
                      </button>
                    </MagnetWrapper>
                  </div>
                </div>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
    </div>
  );
}
