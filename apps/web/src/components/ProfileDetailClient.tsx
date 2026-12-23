"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Heart,
  MessageCircle,
  Lock,
  AlertTriangle,
  Sparkles,
  Phone,
  Compass,
  Video,
} from "lucide-react";
import { PortalNav } from "@/components/PortalNav";
import { ProtectedPortrait } from "@/components/ProtectedPortrait";
import { useToast } from "@/components/ToastProvider";
import type { ScoredProfileWithExtras } from "@/lib/profile-service";

export function ProfileDetailClient({
  targetId,
  initialProfile,
  initialSignedIn,
  initialQuotaBanner,
  initialInterestState,
  initialPhotoReqState,
  isStaffViewer = false,
}: {
  targetId: string;
  initialProfile: ScoredProfileWithExtras | null;
  initialSignedIn: boolean;
  initialQuotaBanner: string;
  initialInterestState: string | null;
  initialPhotoReqState: string | null;
  isStaffViewer?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [profile, setProfile] = useState<ScoredProfileWithExtras | null>(initialProfile);
  const signedIn = initialSignedIn;
  const quotaBanner = initialQuotaBanner;
  const [interestState, setInterestState] = useState<string | null>(initialInterestState);
  const [photoReqState, setPhotoReqState] = useState<string | null>(initialPhotoReqState);
  const [note, setNote] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [kundliGuna, setKundliGuna] = useState<{ totalScore: number; maxScore: number; label: string } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("Misleading details / spam");

  async function sendInterest() {
    try {
      const res = await fetch("/api/app/interests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId, message: note }),
      });
      const j = (await res.json()) as { ok?: boolean; error?: string };
      const msg = j.ok ? "Interest sent cleanly!" : (j.error ?? "Sign in to send interest.");
      setStatusMsg(msg);
      if (j.ok) {
        setInterestState("PENDING");
        toast.success(msg);
      } else {
        toast.error(msg);
      }
    } catch {
      toast.error("Network error sending interest.");
    }
  }

  async function requestPhoto() {
    try {
      const res = await fetch("/api/app/photo-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownerId: targetId }),
      });
      const j = (await res.json()) as { ok?: boolean; error?: string };
      if (j.ok) {
        setPhotoReqState("PENDING");
        setStatusMsg("Private photo access request sent.");
        toast.success("Private photo access request sent.");
      } else {
        const m = j.error ?? "Please sign in first.";
        setStatusMsg(m);
        toast.error(m);
      }
    } catch {
      toast.error("Network error sending photo request.");
    }
  }

  async function toggleShortlist() {
    try {
      const res = await fetch("/api/app/shortlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId }),
      });
      const j = (await res.json()) as { ok?: boolean; shortlisted?: boolean; error?: string };
      if (j.ok && profile) {
        setProfile({ ...profile, isShortlisted: Boolean(j.shortlisted) });
        const m = j.shortlisted ? "Added to Shortlist." : "Removed from Shortlist.";
        setStatusMsg(m);
        toast.success(m);
        if (j.shortlisted && typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("justshadi:celebrate"));
        }
      } else {
        const m = j.error ?? "Sign in to shortlist.";
        setStatusMsg(m);
        toast.error(m);
      }
    } catch {
      toast.error("Network error updating shortlist.");
    }
  }

  async function runQuickKundliCompare() {
    if (!profile) return;
    if (!signedIn) {
      toast.info("Sign in free to compare your chart with this member.");
      router.push(`/login?next=${encodeURIComponent(`/app/profile/${targetId}`)}`);
      return;
    }
    try {
      const res = await fetch("/api/kundli", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "profile_pair",
          targetUserId: targetId,
          lang: "en",
        }),
      });
      const j = (await res.json()) as {
        ok?: boolean;
        error?: string;
        result?: { totalScore: number; maxScore: number; verdict: { titleEn: string } };
      };
      if (j.ok && j.result) {
        setKundliGuna({ totalScore: j.result.totalScore, maxScore: j.result.maxScore, label: j.result.verdict.titleEn });
        toast.success(`Kundli computed: ${j.result.totalScore}/${j.result.maxScore} Gunas`);
      } else {
        toast.error(j.error ?? "Could not compare Ashtakoot charts right now.");
      }
    } catch {
      toast.error("Network error comparing Ashtakoot charts.");
    }
  }

  async function blockOrReport() {
    try {
      const res = await fetch("/api/app/safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "block_and_report", targetId, reason: reportReason }),
      });
      const j = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      setReportOpen(false);
      if (res.ok && j.ok) {
        toast.success(j.message ?? "Blocked and reported safely.");
        router.push("/app");
      } else {
        toast.error(j.error ?? "Could not submit report.");
      }
    } catch {
      toast.error("Network error submitting safety report.");
    }
  }

  if (quotaBanner) {
    return (
      <div className="py-16 max-w-xl mx-auto px-4 text-center space-y-4">
        <div className="bg-cream border border-gold/45 rounded-3xl p-8 space-y-4 shadow-card">
          <h1 className="font-serif text-3xl font-bold text-maroon-deep">Daily View Limit Reached</h1>
          <p className="text-sm text-ink-muted">{quotaBanner}</p>
          <div className="flex justify-center gap-3">
            <Link href="/app/upgrade" className="min-h-[44px] px-6 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center">
              Upgrade Plan &amp; Unlock Views →
            </Link>
            <Link href="/app" className="min-h-[44px] px-5 rounded-full border border-maroon/20 text-maroon-deep text-xs font-bold inline-flex items-center">
              Back to Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="py-16 max-w-xl mx-auto px-4 text-center space-y-3">
        <h1 className="font-serif text-3xl font-bold text-maroon-deep">Profile Unavailable</h1>
        <Link href="/search" className="underline text-maroon-deep font-bold text-sm">Return to Search →</Link>
      </div>
    );
  }

  const score = profile.match?.overallScore ?? 88;

  return (
    <div className="py-10 bg-ivory min-h-[84vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {signedIn && !isStaffViewer && <PortalNav />}
        {isStaffViewer && (
          <div className="mb-5 rounded-2xl bg-cream border border-gold/45 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-maroon-deep">
            <span><strong>Staff Preview Mode:</strong> Read-only public view. Manage KYC &amp; verification in Studio Desk.</span>
            <Link href="/studio" className="font-bold underline">Open Studio Desk →</Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Portrait & Trust Actions */}
          <div className="lg:col-span-5 space-y-4">
            <div className="relative aspect-[4/5] rounded-3xl overflow-hidden bg-cream border-2 border-gold/45 shadow-lift">
              <ProtectedPortrait
                src={profile.photoUrl}
                alt={profile.displayName}
                sizes="(max-width: 1024px) 90vw, 440px"
                priority
                locked={profile.photoAccessGranted === false}
                signedIn={signedIn}
                photoVisibility={profile.photoVisibility}
                lockLabel={`Protected Photo (${profile.photoVisibility ?? "Private"})`}
              />
              {!isStaffViewer && profile.photoAccessGranted === false && (
                <div className="absolute inset-x-0 bottom-16 z-20 flex justify-center px-6">
                  <button
                    type="button"
                    onClick={requestPhoto}
                    disabled={photoReqState === "PENDING"}
                    className="px-5 py-2.5 rounded-full bg-gold text-maroon-deep font-bold text-xs shadow-lift hover:bg-gold-soft transition-colors"
                  >
                    {photoReqState === "PENDING" ? "Photo Request Sent ✓" : "Request Photo Access"}
                  </button>
                </div>
              )}
              <div className="absolute bottom-3 left-3 right-3 z-20 flex justify-between items-center text-[11px] font-bold">
                <span className="px-3 py-1 rounded-full bg-maroon-deep/90 text-gold-soft">
                  {score}% 6-Matrix Match
                </span>
                {profile.blueShieldVerified && (
                  <span className="px-3 py-1 rounded-full bg-emerald-800/90 text-white inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Blue-Shield ID
                  </span>
                )}
              </div>
            </div>

            {profile.videoUrl && (
              <div className="bg-cream border border-gold/35 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-maroon-deep">
                  <Video className="w-4 h-4 text-gold-dark" /> 60-Second Video Introduction
                </div>
                <video src={profile.videoUrl} controls playsInline preload="metadata" className="w-full rounded-xl bg-black aspect-video" />
              </div>
            )}

            {!isStaffViewer && (
              <div className="bg-cream border border-maroon/12 rounded-2xl p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={toggleShortlist}
                    className="flex-1 min-h-[42px] px-4 rounded-xl border border-maroon/20 bg-white font-bold text-maroon-deep inline-flex items-center justify-center gap-1.5"
                  >
                    <Heart className={`w-4 h-4 ${profile.isShortlisted ? "fill-maroon-deep" : ""}`} />
                    {profile.isShortlisted ? "Shortlisted" : "Shortlist"}
                  </button>
                  <button
                    type="button"
                    onClick={runQuickKundliCompare}
                    className="flex-1 min-h-[42px] px-4 rounded-xl border border-gold/45 bg-ivory font-bold text-maroon-deep inline-flex items-center justify-center gap-1.5"
                  >
                    <Compass className="w-4 h-4 text-gold-dark" /> 1-Click Kundli
                  </button>
                </div>

                {kundliGuna && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
                    Ashtakoot Score: {kundliGuna.totalScore}/{kundliGuna.maxScore} · {kundliGuna.label}
                  </div>
                )}

                {signedIn && (
                  <button
                    type="button"
                    onClick={() => setReportOpen(!reportOpen)}
                    className="w-full py-2 text-[11px] text-ink-muted hover:text-rose-700 inline-flex items-center justify-center gap-1"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> Block or Report Profile
                  </button>
                )}

                {reportOpen && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                    <select aria-label="Reason for report" value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full p-2 rounded-lg border text-xs bg-white">
                      <option>Misleading details / spam</option>
                      <option>Inappropriate messages</option>
                      <option>Duplicate or fake photo</option>
                    </select>
                    <button type="button" onClick={blockOrReport} className="w-full py-2 rounded-lg bg-rose-700 text-white font-bold">
                      Confirm Block &amp; Submit Safety Report
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Detailed Matrix & Outreach */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card space-y-5">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-gold-dark">
                  {profile.communityLabel} · {profile.cityLabel}
                </div>
                <h1 className="font-serif text-3xl sm:text-5xl font-bold text-maroon-deep mt-1">{profile.displayName}</h1>
                <p className="text-sm text-ink-muted mt-1">
                  {profile.age} yrs · {profile.heightLabel} ({profile.weightLabel}) · Own Gotra: <strong>{profile.ownGotra}</strong> · Maternal: {profile.maternalGotra}
                </p>
              </div>

              {profile.bioShort && <p className="text-sm text-ink leading-relaxed bg-white p-4 rounded-2xl border border-maroon/10">{profile.bioShort}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-white border border-maroon/10"><strong>Education:</strong> {profile.educationLabel}</div>
                <div className="p-3.5 rounded-2xl bg-white border border-maroon/10"><strong>Profession:</strong> {profile.professionLabel}</div>
                <div className="p-3.5 rounded-2xl bg-white border border-maroon/10"><strong>Lifestyle:</strong> {profile.dietLabel} · {profile.manglikLabel}</div>
                <div className="p-3.5 rounded-2xl bg-white border border-maroon/10"><strong>Family:</strong> {profile.familyLabel}</div>
                {profile.fatherOccupation && <div className="p-3.5 rounded-2xl bg-white border border-maroon/10"><strong>Father:</strong> {profile.fatherOccupation}</div>}
                {profile.incomePersonal && <div className="p-3.5 rounded-2xl bg-white border border-maroon/10"><strong>Income Bracket:</strong> {profile.incomePersonal}</div>}
              </div>

              {/* Contact / Interest Gating */}
              {isStaffViewer ? (
                <div className="p-4 rounded-2xl bg-ivory border border-gold/45 text-xs text-maroon-deep flex flex-wrap items-center justify-between gap-2">
                  <span>Staff session active — inspect private contact &amp; moderation controls inside Studio Desk.</span>
                  <Link href="/studio" className="px-4 py-1.5 rounded-full bg-maroon-deep text-gold-soft font-bold">
                    Studio Desk →
                  </Link>
                </div>
              ) : profile.phoneUnlocked ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-emerald-900 space-y-0.5">
                    <div className="font-bold flex items-center gap-1.5"><Phone className="w-4 h-4" /> Mutual Consent Active — Phone &amp; Employer Unlocked</div>
                    <div>Mobile: <strong>+91 {profile.phoneUnlocked}</strong> {profile.employerUnlocked ? `· Employer: ${profile.employerUnlocked}` : ""}</div>
                  </div>
                  <Link href={`/app/chat?peerId=${profile.userId}`} className="px-5 py-2.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5">
                    <MessageCircle className="w-4 h-4" /> Open Safe Chat →
                  </Link>
                </div>
              ) : signedIn ? (
                <div className="p-4 rounded-2xl bg-ivory border border-gold/45 space-y-3">
                  {interestState === "PENDING" ? (
                    <p className="text-xs font-bold text-maroon-deep">
                      Interest Request Pending · Phone &amp; Safe Chat unlock automatically upon acceptance.
                    </p>
                  ) : (
                    <>
                      {(interestState === "DECLINED" || interestState === "WITHDRAWN") && (
                        <p className="text-xs font-medium text-ink-muted">
                          {interestState === "DECLINED"
                            ? "Your earlier request was declined. You can send an updated note to request again."
                            : "You withdrew an earlier request. Send again whenever your family is ready."}
                        </p>
                      )}
                      <input aria-label="Optional warm 1-line family note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Optional warm 1-line family note..."
                        className="w-full min-h-[42px] px-3.5 rounded-xl border border-maroon/20 bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={sendInterest}
                        className="min-h-[44px] w-full rounded-xl bg-maroon-deep text-ivory font-bold text-xs flex items-center justify-center gap-2"
                      >
                        <Heart className="w-4 h-4 text-gold-soft" />{" "}
                        {interestState === "DECLINED" || interestState === "WITHDRAWN"
                          ? "Resend Interest Request →"
                          : "Send Interest Request →"}
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-maroon-deep text-ivory flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="flex items-center gap-2"><Lock className="w-4 h-4 text-gold-soft" /> Surname, employer &amp; contact stay hidden until you sign in &amp; match.</span>
                  <Link href={`/register?next=${encodeURIComponent(`/app/profile/${targetId}`)}`} className="px-5 py-2 rounded-full bg-gold text-maroon-deep font-bold">
                    Register Free in 45s →
                  </Link>
                </div>
              )}

              {statusMsg && <div className="text-xs font-semibold text-maroon-deep bg-white p-3 rounded-xl border border-gold/45">{statusMsg}</div>}
            </div>

            {/* Why You Match 6-Matrix Breakdown */}
            {profile.match && (
              <div className="bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 shadow-card space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl font-bold text-maroon-deep flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-gold-dark" /> Why You Match
                  </h2>
                  <span className="font-serif text-2xl font-bold text-gold-dark tabular-nums">{score}/100</span>
                </div>

                {profile.match.highlights.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {profile.match.highlights.map((h) => (
                      <span key={h} className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
                        ✓ {h}
                      </span>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
                  {[
                    ["1. Culture & Gotra Safety", profile.match.matrixScores.cultural],
                    ["2. Physical (Height/Weight/Health)", profile.match.matrixScores.physical],
                    ["3. Location & Relocation", profile.match.matrixScores.geography],
                    ["4. Education, Career & Income", profile.match.matrixScores.career],
                    ["5. Lifestyle, Diet & Habits", profile.match.matrixScores.lifestyle],
                    ["6. Family Values & Kundli DNA", profile.match.matrixScores.familyAstro],
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)}>
                      <div className="flex justify-between font-semibold mb-1">
                        <span>{lbl}</span>
                        <span className="tabular-nums">{val}/100</span>
                      </div>
                      <div className="h-2 rounded-full bg-maroon/10 overflow-hidden">
                        <div className="h-full bg-maroon-deep rounded-full" style={{ width: `${val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3 Q&A Prompts */}
            {profile.prompts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {profile.prompts.map((pr) => (
                  <div key={pr.q} className="p-5 rounded-3xl bg-cream border border-maroon/12 space-y-1.5">
                    <div className="text-xs font-bold text-gold-dark">{pr.q}</div>
                    <p className="font-serif italic text-lg text-maroon-deep">&ldquo;{pr.a}&rdquo;</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
