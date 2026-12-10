"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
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
import type { PublicProfileCardDTO } from "@/lib/demo-profiles";
import { MagnetWrapper } from "@/components/ReactBitsMotion";
import { useToast } from "@/components/ToastProvider";
import {
  BlueShieldHeritageBadge,
  CompatibilityFitArc,
  MandapCrestLogo,
} from "@/components/BespokeSvgElements";

interface SwipeActionRecord {
  profile: PublicProfileCardDTO;
  action: "RIGHT_LIKE" | "LEFT_PASS";
}

export function SwipeDeck({ profiles, signedIn = false }: { profiles: PublicProfileCardDTO[]; signedIn?: boolean }) {
  const { toast } = useToast();
  const [index, setIndex] = useState(0);
  const [history, setHistory] = useState<SwipeActionRecord[]>([]);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [stagePrompt, setStagePrompt] = useState<"none" | "stage2" | "done">("none");
  const [oneLineNote, setOneLineNote] = useState("");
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
    const noteToSend = action === "RIGHT_LIKE" ? oneLineNote.trim() : "";

    setHistory((prev) => [...prev, { profile: current, action }]);
    setIndex((i) => i + 1);
    x.set(0);
    setShowBreakdown(false);
    setOneLineNote("");

    try {
      const r = await fetch("/api/app/swipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId, action, note: noteToSend }),
      });
      if (r.status === 401) {
        setSyncNotice("Preview mode active — sign in free to persist interests & sync with mobile app.");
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
    setHistory((prev) => prev.slice(0, -1));
    setIndex((i) => Math.max(0, i - 1));
    x.set(0);
    setShowBreakdown(false);
    try {
      const r = await fetch("/api/app/swipe/undo", { method: "POST" });
      if (signedIn && r.ok) {
        toast.info("Last swipe undone.");
      }
    } catch {}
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
        <h3 className="font-serif text-3xl font-semibold text-maroon-deep">Curated stack complete</h3>
        <p className="text-sm text-ink-muted mt-2 mb-6">
          {history.filter((h) => h.action === "RIGHT_LIKE").length} shortlisted / interested ·{" "}
          {history.filter((h) => h.action === "LEFT_PASS").length} passed (used to tune your 6-Matrix feed).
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
            Replay Curated Stack
          </button>
          <Link
            href={signedIn ? "/app" : "/register"}
            className="min-h-[44px] px-6 py-2.5 rounded-full border border-maroon/25 text-maroon-deep font-semibold text-sm flex items-center"
          >
            {signedIn ? "Open Member Portal →" : "Register Free to Save →"}
          </Link>
        </div>
      </motion.div>
    );
  }

  const score = current.match?.overallScore ?? 90;

  return (
    <div className="max-w-lg mx-auto relative">
      {/* Contextual Progressive Stage 2 Nudge Banner */}
      <AnimatePresence>
        {stagePrompt === "stage2" && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mb-4 rounded-2xl bg-ivory-deep border border-gold/55 p-4 flex items-start justify-between gap-3 shadow-card"
          >
            <div className="text-xs text-ink leading-relaxed">
              <strong className="text-maroon-deep block mb-0.5">Quick 20s Boost · Stage 2 Progressive Check</strong>
              Interest saved! Adding <strong>1 verified portrait + education details</strong> boosts family reply rates before formal requests.
            </div>
            <button
              type="button"
              onClick={() => setStagePrompt("done")}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-maroon-deep text-ivory text-xs font-semibold shrink-0"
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
            className="hidden sm:block absolute inset-x-4 -bottom-3 h-full rounded-3xl bg-ivory-deep border border-maroon/12 shadow-card pointer-events-none scale-[0.97]"
          />
        )}

        {/* Active Spring Draggable Card (motion/react physics) */}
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
            className="relative bg-cream border border-gold/40 rounded-3xl overflow-hidden shadow-lift select-none touch-pan-y cursor-grab active:cursor-grabbing"
          >
            {/* Interpolated Drag Stamps */}
            <motion.div
              style={{ opacity: rightStampOpacity }}
              className="pointer-events-none absolute top-6 left-6 z-30 px-4 py-2 rounded-full bg-emerald-700 text-white font-bold text-xs tracking-widest shadow-lg border border-white/40"
            >
              RIGHT · INTEREST ♥
            </motion.div>
            <motion.div
              style={{ opacity: leftStampOpacity }}
              className="pointer-events-none absolute top-6 right-6 z-30 px-4 py-2 rounded-full bg-rose-700 text-white font-bold text-xs tracking-widest shadow-lg border border-white/40"
            >
              LEFT · PASS ✕
            </motion.div>

            {/* Portrait Canvas */}
            <div className="relative aspect-[4/3] w-full bg-ivory-deep overflow-hidden">
              <Image
                src={current.photoUrl}
                alt={`${current.displayName} studio portrait`}
                fill
                sizes="(max-width: 768px) 92vw, 520px"
                className="object-cover object-top pointer-events-none"
                draggable={false}
              />
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-maroon-deep via-maroon-deep/55 to-transparent" />

              <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-maroon-deep/80 backdrop-blur-md border border-gold/40 text-gold-soft text-[10px] font-bold uppercase tracking-wider tabular-nums">
                  {index + 1} / {profiles.length} · Watermarked
                </span>
                <button
                  type="button"
                  aria-expanded={showBreakdown}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowBreakdown((b) => !b);
                  }}
                  className="px-3 py-1.5 rounded-full bg-ivory/95 text-maroon-deep font-bold text-xs inline-flex items-center gap-1.5 shadow-sm hover:bg-gold-soft"
                >
                  <span className="tabular-nums">{score}% 6-Matrix</span>
                  <Info className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="absolute inset-x-0 bottom-0 p-5 text-ivory">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-serif text-3xl font-semibold text-white leading-none">{current.displayName}</h3>
                  {current.blueShieldVerified && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-600/80 border border-blue-200/40 text-white text-[11px] font-bold">
                      <BlueShieldHeritageBadge size={14} /> Blue-Shield
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-ivory/90 mt-1.5 tabular-nums">
                  {current.age} yrs · {current.heightLabel} ({current.weightLabel}) · {current.communityLabel} · Gotra: {current.ownGotra}
                </p>
              </div>
            </div>

            {/* Card Details & Prompts */}
            <div className="p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-ink">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-gold-dark shrink-0" />
                  <span>{current.cityLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-gold-dark shrink-0" />
                  <span>{current.dietLabel} · {current.manglikLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-gold-dark shrink-0" />
                  <span className="truncate">{current.educationLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-gold-dark shrink-0" />
                  <span className="truncate">{current.professionLabel}</span>
                </div>
              </div>

              {current.prompts[0] && (
                <div className="p-3.5 rounded-2xl bg-ivory border border-maroon/10">
                  <div className="text-[11px] uppercase tracking-wider text-gold-dark font-bold">{current.prompts[0].q}</div>
                  <p className="text-sm text-ink mt-1 font-serif italic">&ldquo;{current.prompts[0].a}&rdquo;</p>
                </div>
              )}

              {current.match && current.match.highlights.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {current.match.highlights.map((h) => (
                    <span key={h} className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-semibold">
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
                    className="p-4 rounded-2xl bg-ivory-deep border border-gold/45 space-y-2.5 text-xs"
                  >
                    <div className="font-bold text-maroon-deep uppercase tracking-wider flex items-center justify-between">
                      <span>6-Matrix Compatibility Score</span>
                      <span className="tabular-nums">{score}/100</span>
                    </div>
                    {[
                      ["1. Culture & Gotra Safety", current.match.matrixScores.cultural],
                      ["2. Physical (Height/Weight/Health)", current.match.matrixScores.physical],
                      ["3. Location & Relocation", current.match.matrixScores.geography],
                      ["4. Education, Career & Income", current.match.matrixScores.career],
                      ["5. Lifestyle, Diet & Habits", current.match.matrixScores.lifestyle],
                      ["6. Family Values & 36-Guna Kundli", current.match.matrixScores.familyAstro],
                    ].map(([lbl, val]) => (
                      <div key={String(lbl)}>
                        <div className="flex justify-between font-medium mb-1">
                          <span>{lbl}</span>
                          <span className="tabular-nums font-bold">{val}/100</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-maroon/10 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${val}%` }}
                            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                            className="h-full bg-maroon-deep rounded-full"
                          />
                        </div>
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Optional 1-line intro note & Magnetic Action Dock */}
              <div className="pt-2 space-y-2.5" onPointerDown={(e) => e.stopPropagation()}>
                <input
                  value={oneLineNote}
                  onChange={(e) => setOneLineNote(e.target.value)}
                  placeholder="Optional 1-line warm note before swiping right..."
                  maxLength={140}
                  className="w-full min-h-[38px] px-3.5 rounded-full border border-maroon/15 bg-white text-xs"
                />
                {syncNotice && (
                  <div className="text-[11px] text-center text-maroon-deep font-semibold">
                    {syncNotice}{" "}
                    {!signedIn && (
                      <Link href="/register" className="underline text-gold-dark">Register Free</Link>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-1 flex items-center justify-center gap-4" onPointerDown={(e) => e.stopPropagation()}>
                <MagnetWrapper strength={5}>
                  <button
                    type="button"
                    aria-label="Pass left"
                    onClick={() => act("LEFT_PASS")}
                    className="w-14 h-14 rounded-full border-2 border-rose-200 bg-white text-rose-700 flex items-center justify-center hover:bg-rose-50 transition-colors shadow-sm"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </MagnetWrapper>
                <button
                  type="button"
                  aria-label="Undo last swipe"
                  disabled={history.length === 0}
                  onClick={undoLast}
                  className="w-12 h-12 rounded-full border border-gold/45 bg-ivory text-ink-muted flex items-center justify-center hover:text-maroon-deep disabled:opacity-40"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <MagnetWrapper strength={5}>
                  <button
                    type="button"
                    aria-label="Send interest right"
                    onClick={() => act("RIGHT_LIKE")}
                    className="w-14 h-14 rounded-full border-2 border-gold bg-maroon-deep text-gold-soft flex items-center justify-center hover:bg-maroon transition-colors shadow-gold"
                  >
                    <Heart className="w-6 h-6 fill-current" />
                  </button>
                </MagnetWrapper>
              </div>

              <div className="flex items-center justify-between text-[11px] text-ink-muted pt-1">
                <span className="flex items-center gap-1">
                  <Lock className="w-3 h-3 text-gold-dark" /> Contacts stay gated
                </span>
                <span>Drag card or press ← / → / Z</span>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>
    </div>
  );
}
