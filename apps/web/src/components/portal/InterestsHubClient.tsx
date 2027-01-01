"use client";

import { peekPortal, rememberPortal, clearPortalCache } from "@/lib/portal-cache";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { Check, X, MessageCircle, Heart, Phone, RotateCcw } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import type { ScoredProfileWithExtras } from "@/lib/profile-service";
import { useLanguage } from "@/components/LanguageContext";
import { EXTRA_UI_DICT } from "@/lib/i18n-extended";

interface InterestItem {
  id: string;
  status: string;
  direction: "SENT" | "RECEIVED";
  message: string | null;
  createdAt: string;
  profile: ScoredProfileWithExtras | null;
}

const EMPTY_COPY = {
  received: { title: "No requests waiting", body: "When another family sends you an interest, it appears here for you to accept or decline." },
  sent: { title: "You have not sent an interest yet", body: "Send an interest from any profile. Contact details stay private until it is accepted." },
  accepted: { title: "No accepted matches yet", body: "Once an interest is accepted on either side, the match appears here and private chat opens." },
  declined: { title: "Nothing declined", body: "Requests that were declined or withdrawn are kept here." },
  shortlisted: { title: "Your shortlist is empty", body: "Tap the heart on a profile to keep it here and compare with your family later." },
} as const;

export default function InterestsHubPage() {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const pt = EXTRA_UI_DICT[lang].portal;
  const isHi = lang === "hi";
  const [tab, setTab] = useState<"received" | "sent" | "accepted" | "declined" | "shortlisted">("received");
  const [data, setData] = useState<{
    received: InterestItem[];
    sent: InterestItem[];
    accepted: InterestItem[];
    declined: InterestItem[];
    shortlisted: ScoredProfileWithExtras[];
  }>({ received: [], sent: [], accepted: [], declined: [], shortlisted: [] });
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const show = useCallback((j: typeof data) => {
    setData({
      received: j.received ?? [],
      sent: j.sent ?? [],
      accepted: j.accepted ?? [],
      declined: j.declined ?? [],
      shortlisted: j.shortlisted ?? [],
    });
    setLoading(false);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/app/interests", { cache: "no-store" });
      if (res.status === 401) {
        clearPortalCache();
        setUnauth(true);
        return;
      }
      const j = (await res.json()) as typeof data & { ok: boolean };
      if (j.ok) {
        rememberPortal("/api/app/interests", j);
        show(j);
      }
    } finally {
      setLoading(false);
    }
  }, [show]);

  useEffect(() => {
    const seen = peekPortal<typeof data>("/api/app/interests");
    if (seen) show(seen);
    load();
  }, [load, show]);

  async function respond(interestId: string, status: "ACCEPTED" | "DECLINED" | "WITHDRAWN") {
    try {
      const res = await fetch("/api/app/interests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interestId, status }),
      });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(j.error ?? "Could not update interest status.");
        return;
      }
      if (status === "ACCEPTED") toast.success("Interest accepted! Safe Chat & contact unlocked.");
      else if (status === "DECLINED") toast.info("Interest declined.");
      else toast.info("Interest withdrawn.");
      load();
    } catch {
      toast.error("Network error responding to interest.");
    }
  }

  async function resendInterest(interestId: string, targetId: string) {
    setResendingId(interestId);
    try {
      const res = await fetch("/api/app/interests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) {
        toast.error(j.error ?? "Could not resend interest request.");
        return;
      }
      toast.success("Interest request sent again.");
      load();
    } catch {
      toast.error("Network error resending interest.");
    } finally {
      setResendingId(null);
    }
  }

  if (unauth) {
    return (
      <div className="py-16 bg-ivory min-h-[82vh] text-center">
        <Link href="/login" className="px-6 py-3 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
          Sign In to Open Interests Hub →
        </Link>
      </div>
    );
  }

  const list = tab === "shortlisted" ? [] : data[tab];

  return (
    <div className="pb-10 bg-ivory min-h-[84vh]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">

        <div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-maroon-deep">{pt.interestsTitle}</h1>
          <p className="text-xs text-ink-muted mt-1">{pt.interestsSub}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            ["received", `${isHi ? "प्राप्त" : "Received"} (${data.received.length})`],
            ["sent", `${isHi ? "भेजे गए" : "Sent"} (${data.sent.length})`],
            ["accepted", `${isHi ? "स्वीकृत" : "Accepted"} (${data.accepted.length})`],
            ["declined", `${isHi ? "अस्वीकृत" : "Declined"} (${data.declined.length})`],
            ["shortlisted", `${isHi ? "शॉर्टलिस्ट" : "Shortlisted"} (${data.shortlisted.length})`],
          ].map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k as typeof tab)}
              className={`min-h-[40px] px-4 rounded-full text-xs font-bold border ${
                tab === k ? "bg-maroon-deep text-ivory border-maroon-deep" : "bg-cream border-maroon/15 text-ink"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading interests">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-3xl bg-cream border border-maroon/10 animate-pulse" />
            ))}
          </div>
        ) : tab === "shortlisted" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.shortlisted.length === 0 ? (
              <p className="text-sm text-ink-muted">No shortlisted profiles yet — tap the heart icon on any card or Swipe right.</p>
            ) : (
              data.shortlisted.map((p) => (
                <div key={p.userId} className="bg-cream border border-gold/35 rounded-2xl p-5 flex items-center justify-between gap-4">
                  <div className="text-xs space-y-1">
                    <div className="font-serif text-xl font-bold text-maroon-deep">{p.displayName}</div>
                    <div className="text-ink-muted">{p.age} yrs · {p.cityLabel} · {p.communityLabel}</div>
                  </div>
                  <Link href={`/app/profile/${p.userId}`} className="px-4 py-2 rounded-full bg-maroon-deep text-ivory text-xs font-bold">
                    Open Profile →
                  </Link>
                </div>
              ))
            )}
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={<Heart className="w-7 h-7" />}
            title={
              isHi
                ? tab === "received"
                  ? "कोई प्रतीक्षारत प्रस्ताव नहीं"
                  : tab === "sent"
                    ? "अभी कोई रुचि नहीं भेजी गई"
                    : tab === "accepted"
                      ? "अभी कोई स्वीकृत रिश्ता नहीं"
                      : tab === "declined"
                        ? "कोई अस्वीकृत प्रस्ताव नहीं"
                        : "शॉर्टलिस्ट खाली है"
                : EMPTY_COPY[tab].title
            }
            body={
              isHi
                ? tab === "accepted"
                  ? "दोनों परिवारों की स्वीकृति मिलते ही यहाँ सुरक्षित चैट व संपर्क खुलते हैं।"
                  : "पसंदीदा प्रोफ़ाइल पर रुचि भेजें या दिल के चिह्न से शॉर्टलिस्ट करें।"
                : EMPTY_COPY[tab].body
            }
            primary={{ href: "/app/swipe", label: isHi ? "रिश्ते खोजें" : "Discover matches" }}
            secondary={{ href: "/search", label: isHi ? "फ़िल्टर से खोजें" : "Search with filters" }}
          />
        ) : (
          <div className="space-y-4">
            {list.map((item) => (
              <div key={item.id} className="bg-cream border border-gold/35 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="font-serif text-2xl font-bold text-maroon-deep">
                      {item.profile?.displayName ?? "Verified Member"}
                    </div>
                    {tab === "declined" && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-ivory border border-maroon/15 text-ink-muted">
                        {item.status === "WITHDRAWN" ? "Withdrawn" : "Declined"} · {item.direction === "SENT" ? "You sent" : "Received"}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-ink-muted">
                    {item.profile ? `${item.profile.age} yrs · ${item.profile.heightLabel} · ${item.profile.cityLabel} · ${item.profile.communityLabel}` : ""}
                  </div>
                  {item.message && <p className="text-xs italic text-maroon-deep bg-white px-3 py-1.5 rounded-xl border border-maroon/10 mt-1">&ldquo;{item.message}&rdquo;</p>}
                  {item.status === "ACCEPTED" && item.profile?.phoneUnlocked && (
                    <div className="text-xs font-bold text-emerald-800 flex items-center gap-1 pt-1">
                      <Phone className="w-3.5 h-3.5" /> Unlocked Contact: +91 {item.profile.phoneUnlocked}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {item.profile && (
                    <Link href={`/app/profile/${item.profile.userId}`} className="min-h-[38px] px-4 py-1.5 rounded-full border border-maroon/20 bg-white text-xs font-bold text-maroon-deep inline-flex items-center">
                      {isHi ? "प्रोफ़ाइल देखें" : "View Profile"}
                    </Link>
                  )}
                  {tab === "received" && (
                    <>
                      <button type="button" onClick={() => respond(item.id, "ACCEPTED")} className="min-h-[38px] px-4 py-1.5 rounded-full bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> {isHi ? "स्वीकारें" : "Accept"}
                      </button>
                      <button type="button" onClick={() => respond(item.id, "DECLINED")} className="min-h-[38px] px-4 py-1.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold inline-flex items-center gap-1">
                        <X className="w-3.5 h-3.5" /> {isHi ? "अस्वीकार करें" : "Decline"}
                      </button>
                    </>
                  )}
                  {tab === "sent" && (
                    <button type="button" onClick={() => respond(item.id, "WITHDRAWN")} className="min-h-[38px] px-4 py-1.5 rounded-full bg-ivory text-ink-muted border border-maroon/15 text-xs font-bold">
                      {isHi ? "वापस लें" : "Withdraw"}
                    </button>
                  )}
                  {tab === "accepted" && item.profile && (
                    <Link href={`/app/chat?peerId=${item.profile.userId}`} className="min-h-[38px] px-4 py-1.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5" /> {isHi ? "चैट खोलें" : "Open Safe Chat"}
                    </Link>
                  )}
                  {tab === "declined" && item.profile && (
                    <button
                      type="button"
                      disabled={resendingId === item.id}
                      onClick={() => resendInterest(item.id, item.profile!.userId)}
                      className="min-h-[38px] px-4 py-1.5 rounded-full bg-maroon-deep text-ivory text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />{" "}
                      {resendingId === item.id ? (isHi ? "भेज रहे हैं..." : "Sending...") : (isHi ? "पुनः भेजें" : "Resend Request")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
