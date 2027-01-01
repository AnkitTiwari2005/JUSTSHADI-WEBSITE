"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Download, Loader2, Lock, Share2, ShieldAlert, ShieldCheck, X, Printer } from "lucide-react";
import { NAKSHATRAS, RASHIS } from "@justshadi/kundli";
import type { ShortlistedProfileSnap } from "@/components/ShortlistContext";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastProvider";
import { BlueShieldHeritageBadge } from "@/components/BespokeSvgElements";
import { downloadElementPdf, preloadDirectPdf } from "@/lib/direct-pdf";
import { printBlackAndWhiteThen, printThenRelease } from "@/lib/print-ink";

export function FamilyMatchCompareModal({
  open,
  onClose,
  profiles,
  signedIn,
}: {
  open: boolean;
  onClose: () => void;
  profiles: ShortlistedProfileSnap[];
  signedIn: boolean;
}) {
  const { lang } = useLanguage();
  const { toast } = useToast();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const compareSheetRef = useRef<HTMLElement>(null);
  const [downloadingPdf, setDownloadingPdf] = useState<false | "colour" | "bw">(false);

  const [seekerOwnGotra, setSeekerOwnGotra] = useState("");
  const [seekerMamaGotra, setSeekerMamaGotra] = useState("");
  const [seekerRashiIdx, setSeekerRashiIdx] = useState<string>("");
  const [seekerNakIdx, setSeekerNakIdx] = useState<string>("");

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    else if (!open && dlg.open) dlg.close();
  }, [open]);

  function handleBackdropPointer(e: React.PointerEvent<HTMLDialogElement>) {
    const d = e.currentTarget;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      d.close();
      onClose();
    }
  }

  const normalizedOwn = seekerOwnGotra.trim().toLowerCase();
  const normalizedMama = seekerMamaGotra.trim().toLowerCase();

  // A member's card carries only "A. Tiwari", so a first-letter estimate from it would be wrong. When a Nakshatra is picked,
  // the server compares it with the member's real chart and returns the score.
  const [picked, setPicked] = useState<Record<string, { score: string; label: string }>>({});
  const profileKey = profiles.map((p) => p.userId).join(",");
  // Answers already fetched, so going back to an earlier choice does not spend the server's Kundli request limit again.
  const pickedCache = useRef(new Map<string, { score: string; label: string }>());

  useEffect(() => {
    setPicked({});
    if (!open || !signedIn || seekerNakIdx === "") return;
    const controller = new AbortController();
    for (const userId of profileKey.split(",").filter(Boolean)) {
      const cacheKey = [userId, seekerNakIdx, seekerRashiIdx, lang].join("|");
      const known = pickedCache.current.get(cacheKey);
      if (known) {
        setPicked((prev) => ({ ...prev, [userId]: known }));
        continue;
      }
      void fetch("/api/kundli", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          mode: "profile_pair",
          targetUserId: userId,
          lang,
          self: { nakshatraIndex: Number(seekerNakIdx), ...(seekerRashiIdx !== "" ? { rashiIndex: Number(seekerRashiIdx) } : {}) },
        }),
      })
        .then(async (r) => {
          const j = (await r.json()) as { ok?: boolean; result?: { totalScore: number; verdict: { titleEn: string; titleHi: string } } };
          if (r.status === 429) {
            const label = lang === "hi" ? "कुछ मिनट बाद फिर कोशिश करें" : "Please try again in a few minutes";
            setPicked((prev) => ({ ...prev, [userId]: { score: "—", label } }));
          }
          if (!j.ok || !j.result) return;
          const { totalScore, verdict } = j.result;
          const found = { score: `${totalScore}/36`, label: lang === "hi" ? verdict.titleHi : verdict.titleEn };
          pickedCache.current.set(cacheKey, found);
          setPicked((prev) => ({ ...prev, [userId]: found }));
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, [open, signedIn, lang, profileKey, seekerNakIdx, seekerRashiIdx]);

  const gunaScores = useMemo(() => {
    const map: Record<string, { score: string; label: string; isEstimated: boolean }> = {};
    for (const p of profiles) {
      const fromPick = seekerNakIdx !== "" ? picked[p.userId] : undefined;
      if (fromPick) {
        map[p.userId] = { ...fromPick, isEstimated: false };
      } else if (typeof p.gunaScoreOutOf36 === "number" && p.gunaScoreOutOf36 > 0) {
        map[p.userId] = {
          score: `${p.gunaScoreOutOf36}/36`,
          label: lang === "hi" ? "प्री-स्कोर अष्टकूट" : "Pre-matched Ashtakoot",
          isEstimated: false,
        };
      } else {
        map[p.userId] = {
          score: "— / 36",
          label: !signedIn
            ? lang === "hi" ? "गुण मिलान के लिए साइन-इन करें" : "Sign in to compare charts"
            : lang === "hi" ? "ऊपर अपना नक्षत्र चुनें" : "Pick your Nakshatra above",
          isEstimated: true,
        };
      }
    }
    return map;
  }, [lang, profiles, seekerNakIdx, signedIn, picked]);

  function getGotraStatus(p: ShortlistedProfileSnap) {
    const pOwn = (p.ownGotra ?? "").trim().toLowerCase();
    const pMama = (p.maternalGotra ?? "").trim().toLowerCase();
    const ownHidden = !pOwn || pOwn.includes("signed-in") || pOwn.includes("not specified");
    if (!normalizedOwn && !normalizedMama) {
      return { tone: "neutral" as const, text: p.ownGotra || (lang === "hi" ? "साइन-इन के बाद" : "Signed-in members") };
    }
    if (ownHidden) {
      return { tone: "muted" as const, text: lang === "hi" ? "लॉग इन पर गोत्र जाँच" : "Sign in to check Gotra" };
    }
    if ((normalizedOwn && pOwn === normalizedOwn) || (normalizedMama && pMama === normalizedMama)) {
      return { tone: "warn" as const, text: lang === "hi" ? "समान गोत्र चेतावनी!" : "Same Gotra Collision!" };
    }
    return {
      tone: "safe" as const,
      text: `${lang === "hi" ? "गोत्र सुरक्षित" : "Gotra Safe"} (${p.ownGotra})`,
    };
  }

  function handlePrintComparePdf(ink: "colour" | "bw" = "colour") {
    toast.info(
      lang === "hi"
        ? "प्रिंट डायलॉग में 'Save as PDF' (A4) चुनें।"
        : "Select 'Save as PDF' (A4) in your print dialog for a clean 1-page family sheet."
    );
    document.body.dataset.printCompare = "1";
    window.setTimeout(() => {
      const done = () => delete document.body.dataset.printCompare;
      if (ink === "bw") printBlackAndWhiteThen(done);
      else printThenRelease(done);
    }, 80);
  }

  function buildWhatsAppCompareUrl() {
    const lines = [
      `॥ शुभ विवाह · *JustShadi Family Comparison (${profiles.length} Matches)* ॥`,
      "",
      ...profiles.map((p, i) => {
        const guna = gunaScores[p.userId]?.score ?? "—/36";
        const fit = !signedIn && p.matchScore === 0 ? "6-Matrix" : `${p.matchScore}% Fit`;
        return `*${i + 1}. ${p.displayName}* · ${fit} · Guna: ${guna}\n• ${p.age} yrs, ${p.heightLabel} | ${p.cityLabel}\n• Gotra: ${p.ownGotra || "Protected"} | Diet: ${p.dietLabel || "Diet not stated"}\n• Career: ${p.educationLabel}${p.professionLabel ? ` · ${p.professionLabel}` : ""}`;
      }),
      "",
      "Compare & manage safely on https://justshadi.in",
    ];
    return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
  }

  const hi = lang === "hi";
  const rows: {
    key: string;
    label: string;
    render: (p: ShortlistedProfileSnap) => React.ReactNode;
  }[] = [
    {
      key: "fit",
      label: hi ? "6-मैट्रिक्स स्कोर" : "6-Matrix Fit",
      render: (p) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold tabular-nums">
          {!signedIn && p.matchScore === 0 ? "6-Matrix Ready" : `${p.matchScore}% Fit`}
        </span>
      ),
    },
    {
      key: "guna",
      label: hi ? "36-गुण अष्टकूट" : "36-Guna Ashtakoot",
      render: (p) => {
        const g = gunaScores[p.userId];
        return (
          <div>
            <div className="font-bold text-maroon-deep tabular-nums">{g?.score ?? "—/36"}</div>
            <div className="text-[10px] text-ink-muted">{g?.label}</div>
          </div>
        );
      },
    },
    {
      key: "ageHeight",
      label: hi ? "आयु व ऊँचाई" : "Age & Height",
      render: (p) => (
        <span className="tabular-nums font-medium">
          {p.age} {hi ? "वर्ष" : "yrs"} · {p.heightLabel}
        </span>
      ),
    },
    {
      key: "gotra",
      label: hi ? "स्वयं व मामा गोत्र" : "Own & Mama Gotra",
      render: (p) => {
        const gs = getGotraStatus(p);
        return (
          <div className="space-y-0.5">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                gs.tone === "safe"
                  ? "text-emerald-800"
                  : gs.tone === "warn"
                  ? "text-rose-700"
                  : "text-maroon-deep"
              }`}
            >
              {gs.tone === "safe" && <ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
              {gs.tone === "warn" && <ShieldAlert className="w-3.5 h-3.5 shrink-0" />}
              {gs.text}
            </span>
            <div className="text-[10.5px] text-ink-muted">
              {hi ? "मामा गोत्र:" : "Maternal:"} {p.maternalGotra || (hi ? "साइन-इन के बाद" : "Signed-in members")}
            </div>
          </div>
        );
      },
    },
    {
      key: "communityCity",
      label: hi ? "समुदाय व शहर" : "Community & City",
      render: (p) => (
        <div>
          <div className="font-semibold text-maroon-deep">{p.communityLabel}</div>
          <div className="text-[11px] text-ink-muted">{p.cityLabel}{p.familyLabel ? ` · ${p.familyLabel}` : ""}</div>
        </div>
      ),
    },
    {
      key: "career",
      label: hi ? "शिक्षा एवं करियर" : "Education & Career",
      render: (p) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-ink">{p.educationLabel}</div>
          <div className="text-[11px] text-ink-muted">{p.professionLabel || (hi ? "सत्यापित कार्यक्षेत्र" : "Verified Professional")}</div>
        </div>
      ),
    },
    {
      key: "diet",
      label: hi ? "खान-पान व मांगलिक" : "Diet & Manglik",
      render: (p) => (
        <div>
          <span className="font-medium">{p.dietLabel || "Diet not stated"}</span>
          {p.manglikLabel && <span className="text-[11px] text-ink-muted block">{p.manglikLabel}</span>}
        </div>
      ),
    },
  ];

  const todayStr = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date());

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby="compare-modal-heading"
        onClose={onClose}
        onPointerUp={handleBackdropPointer}
        className="no-print m-auto w-[96vw] max-w-5xl max-h-[92dvh] rounded-3xl bg-ivory text-ink p-0 shadow-2xl border-2 border-gold/55 overflow-hidden backdrop:bg-maroon-deep/55 backdrop:backdrop-blur-xs"
      >
        <div className="max-h-[92dvh] flex flex-col">
          {/* Header */}
          <div className="px-5 py-4 bg-maroon-deep jali text-ivory border-b border-gold/40 flex items-center justify-between gap-3 shrink-0">
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-gold-soft">
                {hi ? "पारिवारिक निर्णय मैट्रिक्स" : "Family Discussion Matrix · Side-by-Side"}
              </div>
              <h2 id="compare-modal-heading" className="font-serif text-2xl font-bold text-white leading-tight">
                {hi ? `${profiles.length} चयनित प्रोफ़ाइलों की तुलना` : `Comparing ${profiles.length} Shortlisted Matches`}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison dialog"
              className="w-10 h-10 rounded-full bg-white/10 border border-gold/35 flex items-center justify-center text-ivory hover:bg-white/20 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Interactive Family Reference Bar */}
          <div className="px-5 py-3 bg-cream border-b border-maroon/12 grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs shrink-0">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                {hi ? "आपका स्वयं गोत्र (जाँच हेतु)" : "Your Own Gotra (Check)"}
              </label>
              <input aria-label={hi ? "आपका स्वयं गोत्र (जाँच हेतु)" : "Your Own Gotra (Check)"}
                type="text"
                value={seekerOwnGotra}
                onChange={(e) => setSeekerOwnGotra(e.target.value)}
                placeholder="e.g. Garg"
                className="w-full min-h-[36px] rounded-xl border border-maroon/20 bg-white px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                {hi ? "मामा गोत्र (जाँच हेतु)" : "Maternal Gotra (Check)"}
              </label>
              <input aria-label={hi ? "मामा गोत्र (जाँच हेतु)" : "Maternal Gotra (Check)"}
                type="text"
                value={seekerMamaGotra}
                onChange={(e) => setSeekerMamaGotra(e.target.value)}
                placeholder="e.g. Bansal"
                className="w-full min-h-[36px] rounded-xl border border-maroon/20 bg-white px-2.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                {hi ? "वर/वधू राशि (गुण मिलान हेतु)" : "Your Moon Rashi (Ashtakoot)"}
              </label>
              <select aria-label={hi ? "वर/वधू राशि (गुण मिलान हेतु)" : "Your Moon Rashi (Ashtakoot)"}
                value={seekerRashiIdx}
                onChange={(e) => setSeekerRashiIdx(e.target.value)}
                className="w-full min-h-[36px] rounded-xl border border-maroon/20 bg-white px-2.5 text-xs"
              >
                <option value="">{hi ? "प्री-स्कोर दिखाएँ" : "Show baseline scores"}</option>
                {RASHIS.map((r) => (
                  <option key={r.index} value={r.index}>
                    {hi ? r.hi : r.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted mb-1">
                {hi ? "जन्म नक्षत्र" : "Your Birth Nakshatra"}
              </label>
              <select aria-label={hi ? "जन्म नक्षत्र" : "Your Birth Nakshatra"}
                value={seekerNakIdx}
                onChange={(e) => setSeekerNakIdx(e.target.value)}
                className="w-full min-h-[36px] rounded-xl border border-maroon/20 bg-white px-2.5 text-xs"
              >
                <option value="">{hi ? "चुनें (वैकल्पिक)" : "Select Nakshatra (optional)"}</option>
                {NAKSHATRAS.map((n) => (
                  <option key={n.index} value={n.index}>
                    {hi ? n.hi : n.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Scrollable Comparison Table */}
          <div className="flex-1 overflow-auto p-4 sm:p-5">
            {profiles.length < 2 ? (
              <div className="p-8 rounded-2xl bg-cream border border-gold/40 text-center space-y-2 text-sm text-ink-muted">
                {hi
                  ? "तुलना देखने के लिए कम से कम 2 प्रोफ़ाइल सहेजें या चुनें।"
                  : "Select at least 2 shortlisted profiles to view the side-by-side matrix."}
              </div>
            ) : (
              <div className="rounded-2xl border border-gold/40 bg-cream overflow-x-auto shadow-card">
                <table className="w-full text-left border-collapse text-xs min-w-[540px]">
                  <thead>
                    <tr className="bg-ivory-deep border-b border-gold/35">
                      <th className="p-3.5 w-36 font-bold uppercase tracking-wider text-[10.5px] text-gold-dark align-bottom">
                        {hi ? "मुख्य विवरण" : "Comparison Pillar"}
                      </th>
                      {profiles.map((p) => (
                        <th key={p.userId} className="p-3.5 min-w-[165px] align-top border-l border-maroon/10">
                          <div className="flex items-center gap-2.5">
                            {p.photoAccessGranted === false ? (
                              <div className="w-12 h-14 rounded-xl bg-maroon-deep border border-gold/50 flex items-center justify-center text-gold-soft shrink-0">
                                <Lock className="w-4 h-4" />
                              </div>
                            ) : (
                              <img
                                src={p.photoUrl}
                                alt={p.displayName}
                                className="w-12 h-14 rounded-xl object-cover object-top border border-gold/45 shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="font-serif text-base font-bold text-maroon-deep truncate">
                                  {p.displayName}
                                </span>
                                {p.blueShieldVerified && <BlueShieldHeritageBadge size={14} />}
                              </div>
                              <Link
                                href={`/app/profile/${p.userId}`}
                                onClick={onClose}
                                className="text-[11px] font-semibold text-gold-dark underline hover:text-maroon"
                              >
                                {hi ? "प्रोफ़ाइल खोलें →" : "Full Profile →"}
                              </Link>
                            </div>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-maroon/10">
                    {rows.map((row) => (
                      <tr key={row.key} className="hover:bg-ivory/60 transition-colors">
                        <td className="p-3.5 font-semibold text-ink-muted align-top bg-ivory/40">
                          {row.label}
                        </td>
                        {profiles.map((p) => (
                          <td key={p.userId} className="p-3.5 align-top border-l border-maroon/10">
                            {row.render(p)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Modal Footer Actions */}
          <div className="px-5 py-3.5 bg-cream border-t border-gold/35 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <span className="text-[11px] text-ink-muted inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-700" />
              {hi ? "परिवार प्रिंट शीट में पूरा नाम व नंबर गोपनीय रहते हैं।" : "First names are shortened and contact numbers stay private in family printouts."}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildWhatsAppCompareUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-900"
              >
                <Share2 className="w-3.5 h-3.5" />
                {hi ? "WhatsApp साझा करें" : "WhatsApp Summary"}
              </a>
              <button
                type="button"
                disabled={Boolean(downloadingPdf) || profiles.length < 2}
                onPointerEnter={preloadDirectPdf}
                onFocus={preloadDirectPdf}
                onClick={async () => {
                  if (!compareSheetRef.current || downloadingPdf || profiles.length < 2) return;
                  setDownloadingPdf("colour");
                  try {
                    const filename = `JustShadi-Family-Comparison-${profiles.length}-Matches.pdf`;
                    await downloadElementPdf({
                      element: compareSheetRef.current,
                      filename,
                      backgroundColor: "#ffffff",
                      revealOffscreen: true,
                    });
                    toast.success(hi ? "तुलना PDF डाउनलोड हो गया!" : "Comparison PDF downloaded directly!");
                  } catch {
                    toast.error(hi ? "PDF डाउनलोड नहीं हो सका — प्रिंट आज़माएं।" : "Could not generate PDF directly. Try Print instead.");
                  } finally {
                    setDownloadingPdf(false);
                  }
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5 hover:bg-maroon shadow-xs disabled:opacity-50"
              >
                {downloadingPdf === "colour" ? <Loader2 className="w-3.5 h-3.5 animate-spin text-gold-soft" /> : <Download className="w-3.5 h-3.5 text-gold-soft" />}
                {downloadingPdf === "colour" ? (hi ? "PDF बन रहा है..." : "Building PDF...") : hi ? "PDF डाउनलोड करें" : "Download PDF"}
              </button>
              <button
                type="button"
                disabled={Boolean(downloadingPdf) || profiles.length < 2}
                onPointerEnter={preloadDirectPdf}
                onFocus={preloadDirectPdf}
                onClick={async () => {
                  if (!compareSheetRef.current || downloadingPdf || profiles.length < 2) return;
                  setDownloadingPdf("bw");
                  try {
                    const filename = `JustShadi-Family-Comparison-${profiles.length}-Matches-BW.pdf`;
                    await downloadElementPdf({
                      element: compareSheetRef.current,
                      filename,
                      ink: "bw",
                      backgroundColor: "#ffffff",
                      revealOffscreen: true,
                    });
                    toast.success(hi ? "तुलना PDF डाउनलोड हो गया!" : "Comparison PDF downloaded directly!");
                  } catch {
                    toast.error(hi ? "PDF डाउनलोड नहीं हो सका — प्रिंट आज़माएं।" : "Could not generate PDF directly. Try Print instead.");
                  } finally {
                    setDownloadingPdf(false);
                  }
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-maroon/30 bg-white text-maroon-deep text-xs font-bold inline-flex items-center gap-1.5 hover:bg-cream disabled:opacity-50"
              >
                {downloadingPdf === "bw" ? <Loader2 className="w-3.5 h-3.5 animate-spin " /> : <Download className="w-3.5 h-3.5" />}
                {downloadingPdf === "bw" ? (hi ? "PDF बन रहा है..." : "Building PDF...") : hi ? "B&W PDF डाउनलोड" : "Download B&W PDF"}
              </button>
              <button
                type="button"
                onClick={() => handlePrintComparePdf()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-maroon/30 bg-white text-maroon-deep text-xs font-bold inline-flex items-center gap-1.5 hover:bg-cream"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{hi ? "प्रिंट" : "Print"}</span>
              </button>
              <button
                type="button"
                onClick={() => handlePrintComparePdf("bw")}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-maroon/30 bg-white text-maroon-deep text-xs font-bold inline-flex items-center gap-1.5 hover:bg-cream"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{hi ? "ब्लैक एंड व्हाइट प्रिंट" : "Black & White Print"}</span>
              </button>
            </div>
          </div>
        </div>
      </dialog>

      {/* Dedicated 1-Page A4 Heirloom Comparison Print Sheet */}
      {profiles.length >= 2 && (
        <section
          ref={compareSheetRef}
          aria-hidden="true"
          className="js-compare-print-sheet hidden print:block border-4 border-double border-gold p-5 bg-white text-maroon-deep print-avoid"
        >
          <div className="flex items-center justify-between border-b-2 border-gold/60 pb-3 mb-4">
            <div>
              <div className="font-dev text-sm font-bold text-gold-dark tracking-wide">॥ शुभ विवाह · JustShadi Family Matrix ॥</div>
              <h1 className="font-serif text-2xl font-bold text-maroon-deep">
                Side-by-Side Family Comparison ({profiles.length} Matches)
              </h1>
            </div>
            <div className="text-right text-[13px] text-ink-muted">
              <div>Prepared on {todayStr}</div>
              <div>Rohini Desk · 011-41424098</div>
            </div>
          </div>

          <table className="js-compare-table w-full text-left border-collapse text-xs print:text-[15px]">
            <thead>
              <tr className="bg-ivory-deep border-b border-gold/60">
                <th className="p-2.5 font-bold w-32">Metric</th>
                {profiles.map((p) => (
                  <th key={p.userId} className="p-2.5 border-l border-gold/40 font-serif text-[18px] font-bold">
                    {p.displayName} {p.blueShieldVerified ? "✓ Blue-Shield" : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-maroon/15">
              {rows.map((row) => (
                <tr key={row.key}>
                  <td className="p-2.5 font-semibold text-ink-muted bg-ivory/40">{row.label}</td>
                  {profiles.map((p) => (
                    <td key={p.userId} className="p-2.5 border-l border-maroon/15 align-top">
                      {row.render(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 pt-2 border-t border-gold/50 flex justify-between text-[12px] text-ink-muted">
            <span>Bhagyodya Matrimonial &amp; Astrology Centre · Sector 15, Rohini, New Delhi</span>
            <span>Confidential Family Review Copy · justshadi.in</span>
          </div>
        </section>
      )}
    </>
  );
}
