"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { fetchClientSession } from "@/lib/client-session";
import { Check, Copy, Heart, Lock, Scale, Share2, Trash2, X } from "lucide-react";
import { getDisplayMatchScore } from "@/lib/demo-profiles";
import type { ProfileCardData } from "@/lib/profile-cards";
import { useToast } from "@/components/ToastProvider";
import { BlueShieldHeritageBadge } from "@/components/BespokeSvgElements";
import { FamilyMatchCompareModal } from "@/components/FamilyMatchCompareModal";
import { publicName } from "@justshadi/shared";

export interface ShortlistedProfileSnap {
  userId: string;
  displayName: string;
  /** 2 = initial plus surname. Entries saved earlier in the browser carry the full first name. */
  nameFormat?: number;
  age: number;
  heightLabel: string;
  cityLabel: string;
  communityLabel: string;
  ownGotra?: string;
  maternalGotra?: string;
  educationLabel: string;
  professionLabel?: string;
  dietLabel?: string;
  manglikLabel?: string;
  familyLabel?: string;
  gunaScoreOutOf36?: number | null;
  photoUrl: string;
  photoAccessGranted?: boolean;
  matchScore: number;
  blueShieldVerified: boolean;
}

interface ShortlistContextValue {
  items: ShortlistedProfileSnap[];
  signedIn: boolean;
  isStaff: boolean;
  isSaved: (userId: string) => boolean;
  /** Brings a saved entry's name up to date from a freshly loaded card. */
  refreshName: (userId: string, displayName: string) => void;
  toggleProfile: (profile: ProfileCardData) => void;
  addProfile: (profile: ProfileCardData, silent?: boolean) => void;
  removeProfile: (userId: string) => void;
  clearAll: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
  openCompare: () => void;
}

const STORAGE_KEY_V2 = "js_shortlist_items_v2";
const STORAGE_KEY_LEGACY = "js_shortlist";
const MAX_SHORTLIST = 30;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toSnap(p: ProfileCardData, signedIn: boolean): ShortlistedProfileSnap {
  return {
    userId: p.userId,
    displayName: p.displayName,
    nameFormat: 2,
    age: p.age,
    heightLabel: p.heightLabel,
    cityLabel: p.cityLabel,
    communityLabel: p.communityLabel,
    ownGotra: p.ownGotra,
    maternalGotra: p.maternalGotra,
    educationLabel: p.educationLabel,
    professionLabel: p.professionLabel,
    dietLabel: p.dietLabel,
    manglikLabel: p.manglikLabel,
    familyLabel: p.familyLabel,
    gunaScoreOutOf36: p.gunaScoreOutOf36 ?? null,
    photoUrl: p.photoUrl,
    photoAccessGranted: p.photoAccessGranted !== false,
    matchScore: getDisplayMatchScore(p, signedIn),
    blueShieldVerified: Boolean(p.blueShieldVerified),
  };
}

function safeParseSnaps(raw: string | null): ShortlistedProfileSnap[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const snaps = parsed.filter(
      (x): x is ShortlistedProfileSnap =>
        Boolean(x) &&
        typeof x === "object" &&
        typeof x.userId === "string" &&
        typeof x.displayName === "string" &&
        typeof x.photoUrl === "string"
    );
    return snaps.map((x) => {
      if (x.nameFormat === 2) return x;
      // Old form "Ankit T.": shorten now; the full surname returns the next time the card is shown.
      const words = x.displayName.trim().split(/\s+/);
      const surname = words.length > 1 ? words.pop()! : "";
      return { ...x, displayName: publicName(words.join(" "), surname) };
    });
  } catch {
    return [];
  }
}

const ShortlistContext = createContext<ShortlistContextValue>({
  items: [],
  signedIn: false,
  isStaff: false,
  isSaved: () => false,
  refreshName: () => {},
  toggleProfile: () => {},
  addProfile: () => {},
  removeProfile: () => {},
  clearAll: () => {},
  openDrawer: () => {},
  closeDrawer: () => {},
  openCompare: () => {},
});

export function useShortlist(): ShortlistContextValue {
  return useContext(ShortlistContext);
}

export function ShortlistProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { toast } = useToast();
  const [items, setItems] = useState<ShortlistedProfileSnap[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const isStaff = Boolean(userRole && ["SUPER_ADMIN", "RM", "MODERATOR"].includes(userRole));
  const [copied, setCopied] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      const snaps = safeParseSnaps(window.localStorage.getItem(STORAGE_KEY_V2));
      setItems(snaps);
    } catch {}
  }, []);

  useEffect(() => {
    let active = true;
    const syncSession = () => {
      void fetchClientSession().then((d) => {
        if (!active) return;
        setSignedIn(Boolean(d?.ok && d.signedIn));
        setUserRole(d?.ok && d.signedIn ? (d.user?.role ?? null) : null);
      });
    };
    syncSession();
    window.addEventListener("justshadi:auth-changed", syncSession);
    return () => {
      active = false;
      window.removeEventListener("justshadi:auth-changed", syncSession);
    };
  }, [pathname]);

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

  const refreshName = useCallback(
    (userId: string, displayName: string) => {
      setItems((prev) => {
        if (!prev.some((i) => i.userId === userId && (i.displayName !== displayName || i.nameFormat !== 2))) return prev;
        const next = prev.map((i) => (i.userId === userId ? { ...i, displayName, nameFormat: 2 } : i));
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const toggleProfile = useCallback(
    (profile: ProfileCardData) => {
      const alreadySaved = items.some((i) => i.userId === profile.userId);
      if (!alreadySaved && items.length >= MAX_SHORTLIST) {
        toast.error(`Guest shortlist supports up to ${MAX_SHORTLIST} profiles. Clear or sign in to save more.`);
        return;
      }

      setItems((prev) => {
        const exists = prev.some((i) => i.userId === profile.userId);
        const next = exists
          ? prev.filter((i) => i.userId !== profile.userId)
          : prev.length >= MAX_SHORTLIST
          ? prev
          : [toSnap(profile, signedIn), ...prev];
        persist(next);
        return next;
      });

      if (alreadySaved) {
        toast.info(`Removed ${profile.displayName} from shortlist.`);
      } else {
        toast.success(`Saved ${profile.displayName} (${Math.min(MAX_SHORTLIST, items.length + 1)} shortlisted).`);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("justshadi:celebrate"));
        }
      }

      if (signedIn && !isStaff && UUID_RE.test(profile.userId)) {
        fetch("/api/app/shortlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetId: profile.userId }),
        }).catch(() => {});
      }
    },
    [items, isStaff, persist, signedIn, toast]
  );

  const addProfile = useCallback(
    (profile: ProfileCardData, silent = false) => {
      if (items.some((i) => i.userId === profile.userId)) return;
      if (items.length >= MAX_SHORTLIST) {
        if (!silent) toast.error(`Shortlist supports up to ${MAX_SHORTLIST} profiles. Clear older picks first.`);
        return;
      }

      setItems((prev) => {
        if (prev.some((i) => i.userId === profile.userId) || prev.length >= MAX_SHORTLIST) return prev;
        const next = [toSnap(profile, signedIn), ...prev];
        persist(next);
        return next;
      });

      if (!silent) {
        toast.success(`Saved ${profile.displayName} (${items.length + 1} shortlisted).`);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("justshadi:celebrate"));
        }
      }
    },
    [items, persist, signedIn, toast]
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
    const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date());
    const lines = [
      `॥ शुभ विवाह · *JustShadi Family Shortlist* ॥`,
      `Curated on ${dateLabel} · ${items.length} Verified ${items.length === 1 ? "Match" : "Matches"}`,
      "",
      ...items.flatMap((it, idx) => {
        const fitTxt = it.matchScore > 0 ? `*${it.matchScore}% 6-Matrix Fit*` : "*6-Matrix Match*";
        const badgeTxt = it.blueShieldVerified ? " · ✓ Blue-Shield ID" : "";
        const specs = [
          `${it.age} yrs`,
          it.heightLabel,
          it.cityLabel,
          it.communityLabel,
        ].filter(Boolean).join(" | ");
        const career = [it.educationLabel, it.professionLabel].filter(Boolean).join(" · ");
        return [
          `*${idx + 1}. ${it.displayName}* (${fitTxt}${badgeTxt})`,
          `• ${specs}`,
          career ? `• ${career}` : "",
          `• Profile: https://justshadi.in/app/profile/${it.userId}`,
          "",
        ].filter(Boolean);
      }),
      "_First names are shortened; employers & contacts stay private until mutual acceptance._",
      "Rohini Desk: *011-41424098* · https://justshadi.in",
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

  const compareProfiles = (() => {
    const picked = items.filter((it) => compareIds.includes(it.userId));
    return (picked.length >= 2 ? picked : items).slice(0, 3);
  })();

  function toggleCompareId(uid: string) {
    setCompareIds((prev) => {
      if (prev.includes(uid)) return prev.filter((x) => x !== uid);
      if (prev.length >= 3) {
        toast.info("You can compare up to 3 shortlisted profiles side by side.");
        return prev;
      }
      return [...prev, uid];
    });
  }

  const openCompare = useCallback(() => {
    if (items.length < 2) {
      toast.info("Save at least 2 profiles to open Side-by-Side Comparison.");
      return;
    }
    dialogRef.current?.close();
    setCompareOpen(true);
  }, [items.length, toast]);

  return (
    <ShortlistContext.Provider
      value={{ items, signedIn, isStaff, isSaved, refreshName, toggleProfile, addProfile, removeProfile, clearAll, openDrawer, closeDrawer, openCompare }}
    >
      {children}

      <FamilyMatchCompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        profiles={compareProfiles}
        signedIn={signedIn}
      />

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
                    : "Saved locally · Private names & numbers protected"}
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
                      {item.photoAccessGranted === false ? (
                        <div className="w-16 h-16 rounded-xl bg-maroon-deep border border-gold/45 shrink-0 flex items-center justify-center text-gold-soft">
                          <Lock className="w-5 h-5" />
                        </div>
                      ) : (
                        <img
                          src={item.photoUrl}
                          alt={`${item.displayName} thumbnail`}
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          className="w-16 h-16 rounded-xl object-cover object-top border border-gold/35 shrink-0 bg-ivory-deep select-none"
                        />
                      )}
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
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
                          <Link
                            href={`/app/profile/${item.userId}`}
                            onClick={closeDrawer}
                            className="font-bold text-maroon-deep underline decoration-gold hover:text-maroon"
                          >
                            View Profile →
                          </Link>
                          <label className="inline-flex items-center gap-1 font-semibold text-maroon-mid/85 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={compareIds.includes(item.userId)}
                              onChange={() => toggleCompareId(item.userId)}
                              className="h-3.5 w-3.5 rounded accent-maroon-deep"
                            />
                            <span>Compare</span>
                          </label>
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

                {/* Full Side-by-Side 2–3 Profile Compare Matrix CTA */}
                {items.length >= 2 && (
                  <div className="rounded-2xl bg-cream border border-gold/55 p-4 space-y-2.5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gold-dark">
                        <Scale className="w-3.5 h-3.5" /> Side-by-Side Compare ({compareProfiles.length})
                      </span>
                      <span className="text-[10.5px] text-ink-muted">6-Matrix · Gotra · 36-Guna · A4 PDF</span>
                    </div>
                    <p className="text-[11px] text-ink-muted leading-snug">
                      Review {compareProfiles.map((p) => p.displayName).join(", ")} together and export a 1-page family sheet.
                    </p>
                    <button
                      type="button"
                      onClick={openCompare}
                      className="w-full min-h-[40px] px-4 py-2 rounded-xl bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-maroon transition-colors"
                    >
                      <Scale className="w-3.5 h-3.5 text-gold-soft" />
                      Compare Selected ({compareProfiles.length}) &amp; Export PDF →
                    </button>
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
                  href={isStaff ? "/studio" : signedIn ? "/app" : "/register"}
                  onClick={closeDrawer}
                  className="min-h-[38px] px-4 py-1.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5 hover:bg-maroon transition-colors"
                >
                  <Lock className="w-3 h-3 text-gold-soft" />
                  {isStaff ? "Open Studio Desk →" : signedIn ? "Open Member Portal →" : "Register Free to Unlock →"}
                </Link>
              </div>
            </div>
          )}
        </div>
      </dialog>
    </ShortlistContext.Provider>
  );
}
