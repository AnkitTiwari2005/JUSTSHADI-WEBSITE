"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, Heart, Lock, Scale, Share2, Trash2, X } from "lucide-react";
import type { PublicProfileCardDTO } from "@/lib/demo-profiles";
import { useToast } from "@/components/ToastProvider";
import { BlueShieldHeritageBadge } from "@/components/BespokeSvgElements";

export interface ShortlistedProfileSnap {
  userId: string;
  displayName: string;
  age: number;
  heightLabel: string;
  cityLabel: string;
  communityLabel: string;
  educationLabel: string;
  photoUrl: string;
  matchScore: number;
  blueShieldVerified: boolean;
}

interface ShortlistContextValue {
  items: ShortlistedProfileSnap[];
  isSaved: (userId: string) => boolean;
  toggleProfile: (profile: PublicProfileCardDTO) => void;
  removeProfile: (userId: string) => void;
  clearAll: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
}

const STORAGE_KEY_V2 = "js_shortlist_items_v2";
const STORAGE_KEY_LEGACY = "js_shortlist";
const MAX_SHORTLIST = 30;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toSnap(p: PublicProfileCardDTO): ShortlistedProfileSnap {
  return {
    userId: p.userId,
    displayName: p.displayName,
    age: p.age,
    heightLabel: p.heightLabel,
    cityLabel: p.cityLabel,
    communityLabel: p.communityLabel,
    educationLabel: p.educationLabel,
    photoUrl: p.photoUrl,
    matchScore: p.match?.overallScore ?? 90,
    blueShieldVerified: Boolean(p.blueShieldVerified),
  };
}

function safeParseSnaps(raw: string | null): ShortlistedProfileSnap[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is ShortlistedProfileSnap =>
        Boolean(x) &&
        typeof x === "object" &&
        typeof x.userId === "string" &&
        typeof x.displayName === "string" &&
        typeof x.photoUrl === "string"
    );
  } catch {
    return [];
  }
}

const ShortlistContext = createContext<ShortlistContextValue>({
  items: [],
  isSaved: () => false,
  toggleProfile: () => {},
  removeProfile: () => {},
  clearAll: () => {},
  openDrawer: () => {},
  closeDrawer: () => {},
});

export function useShortlist(): ShortlistContextValue {
  return useContext(ShortlistContext);
}

export function ShortlistProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [items, setItems] = useState<ShortlistedProfileSnap[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      const snaps = safeParseSnaps(window.localStorage.getItem(STORAGE_KEY_V2));
      setItems(snaps);
    } catch {}
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; signedIn?: boolean } | null) => {
        if (d?.ok && d.signedIn) setSignedIn(true);
      })
      .catch(() => {});
  }, []);

  const persist = useCallback((next: ShortlistedProfileSnap[]) => {
    try {
      window.localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(next));
      window.localStorage.setItem(
        STORAGE_KEY_LEGACY,
        JSON.stringify(next.map((i) => i.userId))
      );
    } catch {}
  }, []);

  const openDrawer = useCallback(() => {
    dialogRef.current?.showModal();
  }, []);

  const closeDrawer = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  const isSaved = useCallback(
    (userId: string) => items.some((i) => i.userId === userId),
    [items]
  );

  const toggleProfile = useCallback(
    (profile: PublicProfileCardDTO) => {
      setItems((prev) => {
        const exists = prev.some((i) => i.userId === profile.userId);
        let next: ShortlistedProfileSnap[];
        if (exists) {
          next = prev.filter((i) => i.userId !== profile.userId);
          toast.info(`Removed ${profile.displayName} from shortlist.`);
        } else {
          if (prev.length >= MAX_SHORTLIST) {
            toast.error(`Guest shortlist supports up to ${MAX_SHORTLIST} profiles. Clear older picks first.`);
            return prev;
          }
          next = [toSnap(profile), ...prev];
          toast.success(`Saved ${profile.displayName} (${next.length} shortlisted).`);
        }
        persist(next);
        return next;
      });

      if (signedIn && UUID_RE.test(profile.userId)) {
        fetch("/api/app/shortlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetId: profile.userId }),
        }).catch(() => {});
      }
    },
    [persist, signedIn, toast]
  );

  const removeProfile = useCallback(
    (userId: string) => {
      setItems((prev) => {
        const target = prev.find((i) => i.userId === userId);
        const next = prev.filter((i) => i.userId !== userId);
        persist(next);
        if (target) toast.info(`Removed ${target.displayName} from shortlist.`);
        return next;
      });
    },
    [persist, toast]
  );

  const clearAll = useCallback(() => {
    setItems([]);
    persist([]);
    toast.info("Shortlist cleared.");
  }, [persist, toast]);

  function handleBackdropPointer(e: React.PointerEvent<HTMLDialogElement>) {
    const d = e.currentTarget;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      d.close();
    }
  }

  function buildShareText(): string {
    const lines = [
      "JustShadi — Curated Family Shortlist",
      "-----------------------------------",
      ...items.map((it, idx) => {
        const fitTxt = it.matchScore > 0 ? `${it.matchScore}% 6-Matrix Fit` : "Blue-Shield Verified";
        return `${idx + 1}. ${it.displayName} (${it.age} yrs · ${it.heightLabel} · ${it.cityLabel})\n   ${it.communityLabel} · ${it.educationLabel} · ${fitTxt}`;
      }),
      "",
      "Browse & verify profiles safely on justshadi.in (Rohini Desk: 011-41424098)",
    ];
    return lines.join("\n");
  }

  async function handleCopyShortlist() {
    if (items.length === 0) return;
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopied(true);
      toast.success("Anonymized family shortlist copied.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Try WhatsApp share.");
    }
  }

  const comparePair = items.length >= 2 ? [items[0]!, items[1]!] : null;

  return (
    <ShortlistContext.Provider
      value={{ items, isSaved, toggleProfile, removeProfile, clearAll, openDrawer, closeDrawer }}
    >
      {children}

      {/* Accessible Native Right-Edge Slide-Out Shortlist Drawer */}
      <dialog
        ref={dialogRef}
        id="guest-shortlist-drawer"
        aria-labelledby="shortlist-drawer-title"
        onPointerUp={handleBackdropPointer}
        className="m-0 ml-auto h-dvh max-h-dvh w-[92vw] max-w-md bg-ivory text-ink p-0 shadow-2xl border-l border-gold/40 backdrop:bg-maroon-deep/50 backdrop:backdrop-blur-xs"
      >
        <div className="h-dvh max-h-dvh flex flex-col">
          {/* Header */}
          <div className="px-5 py-4 bg-maroon-deep text-ivory border-b border-gold/35 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-full bg-gold/20 border border-gold/50 flex items-center justify-center shrink-0">
                <Heart className="w-4 h-4 fill-current text-gold-soft" />
              </span>
              <div className="min-w-0">
                <h2 id="shortlist-drawer-title" className="font-serif text-xl font-bold text-white leading-tight truncate">
                  Saved Shortlist ({items.length})
                </h2>
                <p className="text-[11px] text-ivory/75 truncate">
                  {signedIn
                    ? "Synced cleanly across your family account"
                    : "Saved locally · Private surnames & numbers protected"}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close shortlist drawer"
              onClick={closeDrawer}
              className="w-10 h-10 rounded-full bg-white/10 border border-gold/35 flex items-center justify-center text-ivory hover:bg-white/20 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {items.length === 0 ? (
              <div className="rounded-3xl bg-cream border border-gold/35 p-7 text-center space-y-3 mt-6">
                <span className="w-12 h-12 mx-auto rounded-full bg-ivory-deep border border-gold/40 flex items-center justify-center">
                  <Heart className="w-5 h-5 text-gold-dark" />
                </span>
                <h3 className="font-serif text-xl font-bold text-maroon-deep">Your family shortlist is empty</h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Tap the heart icon on any profile across Homepage, Search, or our 86 Community Portals to compare
                  candidates side by side and share with parents.
                </p>
                <Link
                  href="/search"
                  onClick={closeDrawer}
                  className="min-h-[42px] px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center justify-center hover:bg-maroon"
                >
                  Browse Verified Profiles →
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.userId}
                      className="rounded-2xl bg-cream border border-maroon/12 p-3 flex items-center gap-3 shadow-xs"
                    >
                      <img
                        src={item.photoUrl}
                        alt={`${item.displayName} thumbnail`}
                        className="w-16 h-16 rounded-xl object-cover object-top border border-gold/35 shrink-0 bg-ivory-deep"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-serif font-bold text-base text-maroon-deep truncate">
                              {item.displayName}
                            </span>
                            {item.blueShieldVerified && <BlueShieldHeritageBadge size={14} />}
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-ivory-deep border border-gold/40 text-[10px] font-bold text-maroon-deep tabular-nums shrink-0">
                            {!signedIn && item.matchScore === 0 ? "6-Matrix" : `${item.matchScore}% Fit`}
                          </span>
                        </div>
                        <p className="text-[11px] text-ink-muted truncate mt-0.5 tabular-nums">
                          {item.age} yrs · {item.heightLabel} · {item.cityLabel}
                        </p>
                        <p className="text-[11px] text-maroon/85 truncate font-medium">
                          {item.communityLabel} · {item.educationLabel}
                        </p>
                        <div className="mt-2 flex items-center gap-3 text-[11px]">
                          <Link
                            href={`/app/profile/${item.userId}`}
                            onClick={closeDrawer}
                            className="font-bold text-maroon-deep underline decoration-gold hover:text-maroon"
                          >
                            View Profile →
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeProfile(item.userId)}
                            className="text-ink-muted hover:text-rose-700 font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" /> Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Auto Side-by-Side Comparison of Top 2 Saved Picks */}
                {comparePair && (
                  <div className="rounded-2xl bg-cream border border-gold/45 p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-dark">
                      <Scale className="w-3.5 h-3.5" /> Side-by-Side Compare (Top 2)
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] border-t border-maroon/10 pt-2">
                      <div className="font-bold text-ink-muted">Attribute</div>
                      <div className="font-bold text-maroon-deep truncate">{comparePair[0]!.displayName}</div>
                      <div className="font-bold text-maroon-deep truncate">{comparePair[1]!.displayName}</div>

                      <div className="text-ink-muted">6-Matrix Fit</div>
                      <div className="font-bold text-emerald-800 tabular-nums">
                        {!signedIn && comparePair[0]!.matchScore === 0 ? "6-Matrix" : `${comparePair[0]!.matchScore}%`}
                      </div>
                      <div className="font-bold text-emerald-800 tabular-nums">
                        {!signedIn && comparePair[1]!.matchScore === 0 ? "6-Matrix" : `${comparePair[1]!.matchScore}%`}
                      </div>

                      <div className="text-ink-muted">Age / Height</div>
                      <div className="tabular-nums">{comparePair[0]!.age}y · {comparePair[0]!.heightLabel}</div>
                      <div className="tabular-nums">{comparePair[1]!.age}y · {comparePair[1]!.heightLabel}</div>

                      <div className="text-ink-muted">City</div>
                      <div className="truncate">{comparePair[0]!.cityLabel}</div>
                      <div className="truncate">{comparePair[1]!.cityLabel}</div>

                      <div className="text-ink-muted">Education</div>
                      <div className="truncate">{comparePair[0]!.educationLabel}</div>
                      <div className="truncate">{comparePair[1]!.educationLabel}</div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Sticky Footer Actions */}
          {items.length > 0 && (
            <div className="px-4 py-3.5 bg-cream border-t border-gold/30 space-y-2.5 shrink-0">
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(buildShareText())}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-900 transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" /> WhatsApp Share
                </a>
                <button
                  type="button"
                  onClick={handleCopyShortlist}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-maroon/20 bg-ivory text-maroon-deep text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-gold transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied!" : "Copy List"}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-[11px] font-semibold text-ink-muted hover:text-rose-700 underline"
                >
                  Clear all ({items.length})
                </button>
                <Link
                  href={signedIn ? "/app" : "/register"}
                  onClick={closeDrawer}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5 hover:bg-maroon transition-colors"
                >
                  <Lock className="w-3 h-3 text-gold-soft" />
                  {signedIn ? "Open Member Portal →" : "Register Free to Unlock →"}
                </Link>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </ShortlistContext.Provider>
  );
}
