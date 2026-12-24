"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Lock,
  Heart,
  MapPin,
  GraduationCap,
  Briefcase,
  Utensils,
  Users,
  X,
  Ruler,
} from "lucide-react";
import { getDisplayMatchScore } from "@/lib/demo-profiles";
import type { ProfileCardData } from "@/lib/profile-cards";
import { SpotlightCard, TiltedCard } from "@/components/ReactBitsMotion";
import { BlueShieldHeritageBadge, CompatibilityFitArc } from "@/components/BespokeSvgElements";
import { ProtectedPortrait } from "@/components/ProtectedPortrait";
import { useShortlist } from "@/components/ShortlistContext";

export function ProfileCard({
  profile,
  isShortlisted,
  onToggleShortlist,
  compact = false,
  signedIn = false,
}: {
  profile: ProfileCardData;
  isShortlisted?: boolean;
  onToggleShortlist?: (userId: string) => void;
  compact?: boolean;
  signedIn?: boolean;
}) {
  const modalRef = useRef<HTMLDialogElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const shortlistCtx = useShortlist();
  const fav = typeof isShortlisted === "boolean" ? isShortlisted : shortlistCtx.isSaved(profile.userId);
  const score = getDisplayMatchScore(profile, signedIn);

  useEffect(() => {
    if (previewOpen && modalRef.current && !modalRef.current.open) {
      modalRef.current.showModal();
    }
  }, [previewOpen]);

  function handleBackdropClick(e: React.PointerEvent<HTMLDialogElement>) {
    const d = e.currentTarget;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      d.close();
      setPreviewOpen(false);
    }
  }

  return (
    <TiltedCard maxTilt={3.5} className="h-full">
      <SpotlightCard className="h-full bg-cream border border-maroon/12 rounded-2xl shadow-card hover:shadow-lift hover:border-gold/60 transition-shadow duration-300 flex flex-col">
        <article className="h-full flex flex-col">
          {/* Compact Editorial Portrait — Watermarked & copy-guarded */}
          <div className={`relative ${compact ? "aspect-[4/3]" : "aspect-[5/4]"} w-full bg-ivory-deep overflow-hidden`}>
            <ProtectedPortrait
              src={profile.photoUrl}
              alt={`${profile.displayName} studio portrait`}
              sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 290px"
              locked={profile.photoAccessGranted === false}
              signedIn={signedIn}
              photoVisibility={profile.photoVisibility}
              className="object-cover object-top transition-transform duration-500 hover:scale-[1.03]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-maroon-deep/92 via-maroon-deep/45 to-transparent" />

            {!shortlistCtx.isStaff && (
              <button
                type="button"
                aria-label={fav ? `Remove ${profile.displayName} from shortlist` : `Save ${profile.displayName} to shortlist`}
                aria-pressed={fav}
                onClick={() => {
                  if (onToggleShortlist) onToggleShortlist(profile.userId);
                  else shortlistCtx.toggleProfile(profile);
                }}
                className={`active:scale-90 transition-all duration-200 absolute top-2.5 right-2.5 w-10 h-10 rounded-full border flex items-center justify-center ${
                  fav
                    ? "bg-gold text-maroon-deep border-gold shadow-gold"
                    : "bg-maroon-deep/80 border-ivory/35 text-ivory hover:border-gold"
                }`}
              >
                <Heart className={`w-4 h-4 ${fav ? "fill-current" : ""}`} />
              </button>
            )}

            {/* Calm Lower Editorial Nameplate */}
            <div className="absolute inset-x-0 bottom-0 p-3 text-ivory flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-serif text-lg sm:text-xl font-semibold text-white leading-tight truncate">
                    {profile.displayName}
                  </h3>
                  {profile.blueShieldVerified && (
                    <span role="img" className="js-seal-sheen relative overflow-hidden inline-flex items-center rounded-full" title="Blue-Shield ID Verified" aria-label="Blue-Shield ID Verified">
                      <BlueShieldHeritageBadge size={15} />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-ivory/90 mt-0.5 tabular-nums truncate">
                  {profile.age} yrs · {profile.heightLabel} · {profile.cityLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="min-h-[28px] px-2 py-0.5 rounded-lg bg-ivory/95 text-maroon-deep text-[11px] font-bold tabular-nums shrink-0 hover:bg-gold-soft transition-colors"
                title="View 6-Matrix Breakdown"
              >
                {!signedIn && score === 0 ? "6-Matrix" : `${score}% Fit`}
              </button>
            </div>
          </div>

          {/* Compact Hairline Details Specification */}
          <div className="p-4 flex-1 flex flex-col justify-between gap-3 text-[13px]">
            <dl className="divide-y divide-maroon/10 text-[13px] text-ink">
              <div className="py-1 flex items-baseline justify-between gap-2">
                <dt className="text-ink-muted shrink-0">Community</dt>
                <dd className="font-semibold text-maroon-deep text-right truncate">
                  {profile.communityLabel} · {profile.ownGotra}
                </dd>
              </div>
              <div className="py-1 flex items-baseline justify-between gap-2">
                <dt className="text-ink-muted shrink-0">Physical &amp; Diet</dt>
                <dd className="font-medium text-right truncate">
                  {[profile.weightLabel, profile.dietLabel].filter(Boolean).join(" · ")}
                </dd>
              </div>
              <div className="py-1 flex items-baseline justify-between gap-2">
                <dt className="text-ink-muted shrink-0">Education</dt>
                <dd className="font-medium text-right truncate">{profile.educationLabel}</dd>
              </div>
            </dl>

            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span className="flex items-center gap-1 truncate">
                  <Lock className="w-3 h-3 text-gold-dark shrink-0" />
                  <span className="truncate">Watermarked · Contacts private</span>
                </span>
                {profile.isElite && (
                  <span className="font-bold text-gold-dark uppercase tracking-wider text-[11px] shrink-0">Elite</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="min-h-[44px] sm:min-h-[40px] px-2.5 py-1.5 rounded-xl border border-gold/40 bg-ivory text-maroon-deep font-semibold text-xs shadow-sm hover:border-gold hover:bg-cream transition-all"
                >
                  Quick Biodata
                </button>
                <Link
                  href={signedIn ? `/app/profile/${profile.userId}` : `/register?next=/app/profile/${profile.userId}`}
                  className="btn-3d btn-shimmer min-h-[44px] sm:min-h-[40px] px-2.5 py-1.5 rounded-xl bg-gradient-to-b from-maroon to-maroon-deep text-ivory font-semibold text-xs flex items-center justify-center hover:brightness-110 transition-all"
                >
                  Connect →
                </Link>
              </div>
            </div>
          </div>
        </article>
      </SpotlightCard>

      {/* Lazy Native <dialog> Quick Biodata & 6-Matrix Fit Modal (mounted only on open) */}
      {previewOpen && (
        <dialog
          ref={modalRef}
          aria-labelledby={`modal-title-${profile.userId}`}
          onClose={() => setPreviewOpen(false)}
          onPointerUp={handleBackdropClick}
          className="m-auto w-[94vw] max-w-2xl rounded-3xl bg-ivory text-ink p-0 shadow-2xl border border-gold/45 overflow-hidden"
        >
        <div className="max-h-[90dvh] overflow-y-auto">
          <div className="bg-maroon-deep jali text-ivory p-5 sm:p-6 flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-20 rounded-2xl overflow-hidden border border-gold/60 shrink-0">
                <ProtectedPortrait
                  src={profile.photoUrl}
                  alt={profile.displayName}
                  sizes="80px"
                  locked={profile.photoAccessGranted === false}
                  signedIn={signedIn}
                  photoVisibility={profile.photoVisibility}
                  showCornerSeal={false}
                  lockLabel="Protected"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 id={`modal-title-${profile.userId}`} className="font-serif text-2xl sm:text-3xl font-bold text-white">
                    {profile.displayName}
                  </h2>
                  {profile.blueShieldVerified && (
                    <span className="js-seal-sheen relative overflow-hidden inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cream/95 border border-gold/55 text-maroon-deep text-[11px] font-bold shadow-sm">
                      <BlueShieldHeritageBadge size={14} /> Blue-Shield
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-ivory/85 mt-0.5">
                  {profile.age} yrs · {profile.heightLabel} · {profile.communityLabel} (Own: {profile.ownGotra}, Maternal: {profile.maternalGotra})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <CompatibilityFitArc value={score} max={100} label="Fit" size={58} tone="dark" />
              <button
                type="button"
                aria-label="Close profile preview"
                onClick={() => {
                  modalRef.current?.close();
                  setPreviewOpen(false);
                }}
                className="w-10 h-10 rounded-full bg-white/10 border border-ivory/25 flex items-center justify-center text-ivory shrink-0 hover:bg-white/20"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-cream border border-maroon/10 flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-gold-dark shrink-0" />
                <div><strong>City:</strong> {profile.cityLabel}</div>
              </div>
              <div className="p-3 rounded-2xl bg-cream border border-maroon/10 flex items-center gap-2.5">
                <Ruler className="w-4 h-4 text-gold-dark shrink-0" />
                <div><strong>Physical:</strong> {[profile.heightLabel, profile.weightLabel].filter(Boolean).join(" · ")}</div>
              </div>
              <div className="p-3 rounded-2xl bg-cream border border-maroon/10 flex items-center gap-2.5">
                <GraduationCap className="w-4 h-4 text-gold-dark shrink-0" />
                <div><strong>Education:</strong> {profile.educationLabel}</div>
              </div>
              <div className="p-3 rounded-2xl bg-cream border border-maroon/10 flex items-center gap-2.5">
                <Briefcase className="w-4 h-4 text-gold-dark shrink-0" />
                <div><strong>Profession:</strong> {profile.professionLabel}</div>
              </div>
              <div className="p-3 rounded-2xl bg-cream border border-maroon/10 flex items-center gap-2.5">
                <Utensils className="w-4 h-4 text-gold-dark shrink-0" />
                <div><strong>Lifestyle:</strong> {profile.dietLabel} · {profile.manglikLabel}</div>
              </div>
              <div className="p-3 rounded-2xl bg-cream border border-maroon/10 flex items-center gap-2.5">
                <Users className="w-4 h-4 text-gold-dark shrink-0" />
                <div><strong>Family:</strong> {profile.familyLabel}</div>
              </div>
            </div>

            {profile.prompts.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gold-dark">Personal Q&amp;A Prompts</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {profile.prompts.map((pr) => (
                    <div key={pr.q} className="p-4 rounded-2xl bg-cream border border-maroon/10">
                      <div className="text-[11px] font-bold text-maroon-deep">{pr.q}</div>
                      <p className="font-serif italic text-base text-ink mt-1">&ldquo;{pr.a}&rdquo;</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profile.match && (
              <div className="p-4 rounded-2xl bg-ivory-deep border border-gold/40 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-maroon-deep uppercase tracking-wider">6-Matrix 100-Point Engine Breakdown</span>
                  <span className="font-bold text-gold-dark tabular-nums">{score}/100</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2">
                  {[
                    ["1. Culture & Gotra Gate", profile.match.matrixScores.cultural],
                    ["2. Physical (Height/Weight)", profile.match.matrixScores.physical],
                    ["3. Location & Relocation", profile.match.matrixScores.geography],
                    ["4. Education & Career", profile.match.matrixScores.career],
                    ["5. Lifestyle & Diet", profile.match.matrixScores.lifestyle],
                    ["6. Family Values & Kundli", profile.match.matrixScores.familyAstro],
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)}>
                      <div className="flex justify-between font-medium mb-1">
                        <span>{lbl}</span>
                        <span className="tabular-nums font-bold">{val}/100</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-maroon/10 overflow-hidden">
                        <div className="h-full bg-maroon-deep rounded-full" style={{ width: `${val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-maroon/10">
              <span className="text-xs text-ink-muted flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-gold-dark shrink-0" /> Full surname, employer &amp; contact unlock after registration &amp; consent.
              </span>
              <Link
                href={`/app/profile/${profile.userId}`}
                onClick={() => {
                  modalRef.current?.close();
                  setPreviewOpen(false);
                }}
                className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-full bg-maroon-deep text-ivory font-semibold text-xs flex items-center justify-center hover:bg-maroon whitespace-nowrap"
              >
                Open Full Profile &amp; Connect →
              </Link>
            </div>
          </div>
        </div>
        </dialog>
      )}
    </TiltedCard>
  );
}
