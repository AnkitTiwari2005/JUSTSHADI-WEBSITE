"use client";

import { GST_STATES } from "@/lib/gst-states";
import React, { useEffect, useId, useState } from "react";
import { motion } from "motion/react";
import {
  Calendar,
  Clock,
  PhoneCall,
  Video,
  CheckCircle2,
  ShieldCheck,
  MessageCircle,
  Loader2,
} from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { NakshatraAstrolabeEmblem } from "@/components/BespokeSvgElements";
import { useLanguage } from "@/components/LanguageContext";
import { useToast } from "@/components/ToastProvider";
import {
  CONSULTATION_CHANNELS,
  CONSULTATION_TOPICS,
  buildIstScheduleDays,
  type ConsultationChannel,
  type IstScheduleDay,
} from "@/lib/consultation-slots";

export interface AttachedKundliContext {
  title: string;
  summaryLine: string;
  scoreLabel?: string;
}

interface BookingReceipt {
  bookingRef: string;
  slotDate: string;
  slotTime: string;
  channel: ConsultationChannel;
  topic: string;
  mode: string;
  paidAmountInr?: number;
  message: string;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.async = true;
    s.onload = () => resolve(Boolean(window.Razorpay));
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function PanditSlotBooking({
  id,
  source = "pandit_ji",
  attachedKundli,
  overrideLang,
  defaultTopicId,
}: {
  id?: string;
  source?: "pandit_ji" | "kundli_matching";
  attachedKundli?: AttachedKundliContext;
  overrideLang?: "en" | "hi";
  defaultTopicId?: string;
}) {
  const { lang: ctxLang } = useLanguage();
  const lang = overrideLang ?? ctxLang;
  const { toast } = useToast();
  const channelPillId = useId();

  const [days, setDays] = useState<IstScheduleDay[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [channel, setChannel] = useState<ConsultationChannel>("voice");
  const [topicId, setTopicId] = useState(
    defaultTopicId ?? (attachedKundli ? "kundli-milan" : "kundli-milan")
  );
  const [attachReport, setAttachReport] = useState(true);
  const [wantsPriorityToken, setWantsPriorityToken] = useState(false);
  const [billingState, setBillingState] = useState("");

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [taken, setTaken] = useState<Record<string, string[]>>({});
  const [tokenInr, setTokenInr] = useState(251);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);

  useEffect(() => {
    const schedule = buildIstScheduleDays(7);
    setDays(schedule);
    const firstValidDay = schedule.find((d) => d.availableCount > 0) ?? schedule[0];
    if (firstValidDay) {
      setSelectedDate(firstValidDay.dateIso);
      const firstOpenSlot = firstValidDay.slots.find((s) => s.available);
      if (firstOpenSlot) setSelectedTime(firstOpenSlot.label);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/consultations/book")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { taken?: Record<string, string[]>; priorityTokenInr?: number } | null) => {
        if (!cancelled && j?.taken) setTaken(j.taken);
        if (!cancelled && typeof j?.priorityTokenInr === "number" && j.priorityTokenInr >= 51) setTokenInr(j.priorityTokenInr);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const activeDay = days.find((d) => d.dateIso === selectedDate) ?? days[0];

  // Reconcile the initial sync-picked slot once async `taken` data arrives from `/api/consultations/book`.
  useEffect(() => {
    if (!selectedDate || !selectedTime || !activeDay) return;
    const takenForDay = taken[selectedDate] ?? [];
    if (!takenForDay.includes(selectedTime)) return;
    const nextOpen = activeDay.slots.find((s) => s.available && !takenForDay.includes(s.label));
    setSelectedTime(nextOpen ? nextOpen.label : "");
  }, [taken, selectedDate, selectedTime, activeDay]);
  const topicObj = CONSULTATION_TOPICS.find((t) => t.id === topicId) ?? CONSULTATION_TOPICS[0]!;
  const topicLabel = lang === "hi" ? topicObj.hi : topicObj.en;

  function onSelectDay(day: IstScheduleDay) {
    setSelectedDate(day.dateIso);
    const isOpen = (s: { label: string; available: boolean }) =>
      s.available && !(taken[day.dateIso] ?? []).includes(s.label);
    const currentStillAvailable = day.slots.some((s) => s.label === selectedTime && isOpen(s));
    if (!currentStillAvailable) {
      const nextOpen = day.slots.find(isOpen);
      setSelectedTime(nextOpen ? nextOpen.label : "");
    }
    setError("");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!selectedDate || !selectedTime) {
      setError(lang === "hi" ? "कृपया उपलब्ध तारीख और IST समय चुनें।" : "Please choose an available date and IST slot time.");
      return;
    }

    if (!consent) {
      setError(
        lang === "hi"
          ? "कृपया कॉल हेतु संपर्क की सहमति दें।"
          : "Please accept the consent so our desk can call you."
      );
      return;
    }

    setBusy(true);
    let keepBusyForModal = false;
    try {
      const res = await fetch("/api/consultations/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          mobile,
          city: city || undefined,
          slotDate: selectedDate,
          slotTime: selectedTime,
          channel,
          topic: topicObj.en,
          attachedKundliSummary:
            attachedKundli && attachReport
              ? `${attachedKundli.title} (${attachedKundli.summaryLine})`.slice(0, 300)
              : undefined,
          notes: notes || undefined,
          consent,
          wantsPriorityToken,
          billingState: wantsPriorityToken && billingState ? billingState : undefined,
          source,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        bookingRef?: string;
        mode?: string;
        paymentRequired?: boolean;
        sandboxMode?: boolean;
        razorpayKeyId?: string;
        razorpayOrderId?: string;
        amountInr?: number;
        amountPaise?: number;
        message?: string;
      };

      if (!res.ok || !json.ok || !json.bookingRef) {
        const msg = json.error ?? (lang === "hi" ? "स्लॉट बुक नहीं हो सका।" : "Could not reserve slot.");
        if (res.status === 409 && selectedDate && selectedTime) {
          setTaken((prev) => ({ ...prev, [selectedDate]: [...(prev[selectedDate] ?? []), selectedTime] }));
          setSelectedTime("");
        }
        setError(msg);
        toast.error(msg);
        return;
      }

      if (json.paymentRequired) {
        if (json.sandboxMode && json.razorpayOrderId) {
          const vr = await fetch("/api/consultations/book", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookingRef: json.bookingRef,
              razorpayOrderId: json.razorpayOrderId,
            }),
          });
          if (!vr.ok) {
            const msg = lang === "hi" ? "सैंडबॉक्स टोकन भुगतान सत्यापित नहीं हो सका।" : "Could not confirm sandbox token payment.";
            setError(msg);
            toast.error(msg);
            return;
          }
          const confirmed: BookingReceipt = {
            bookingRef: json.bookingRef,
            slotDate: selectedDate,
            slotTime: selectedTime,
            channel,
            topic: topicLabel,
            mode: "PRIORITY_PAID",
            paidAmountInr: json.amountInr ?? tokenInr,
            message:
              lang === "hi"
                ? `₹${json.amountInr ?? tokenInr} टोकन (सैंडबॉक्स) सहित प्राथमिकता स्लॉट पक्का हो गया है।`
                : `Priority slot confirmed with ₹${json.amountInr ?? tokenInr} sandbox token.`,
          };
          setReceipt(confirmed);
          toast.success(confirmed.message);
          return;
        }

        const loaded = json.razorpayKeyId && json.razorpayOrderId ? await loadRazorpayCheckoutScript() : false;
        if (!loaded || !window.Razorpay || !json.razorpayKeyId || !json.razorpayOrderId) {
          const msg =
            lang === "hi"
              ? `भुगतान विंडो लोड नहीं हो सकी। आपका स्लॉट अनुरोध (${json.bookingRef}) सुरक्षित है — पुनः प्रयास करें या निःशुल्क कॉलबैक चुनें।`
              : `Razorpay checkout could not open (check blocker/network). Your request ref ${json.bookingRef} is saved.`;
          setError(msg);
          toast.error(msg);
          return;
        }

        const rzp = new window.Razorpay({
          key: json.razorpayKeyId,
          amount: json.amountPaise ?? tokenInr * 100,
          currency: "INR",
          name: "JustShadi · Pt. Santosh Shastri Desk",
          description: `Priority Slot ${selectedDate} ${selectedTime} IST`,
          order_id: json.razorpayOrderId,
          prefill: { name, contact: mobile },
          theme: { color: "#4D1622" },
          handler: async (payResp: {
            razorpay_payment_id?: string;
            razorpay_order_id?: string;
            razorpay_signature?: string;
          }) => {
            let verified = false;
            try {
              const vr = await fetch("/api/consultations/book", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  bookingRef: json.bookingRef,
                  razorpayOrderId: payResp.razorpay_order_id ?? json.razorpayOrderId,
                  razorpayPaymentId: payResp.razorpay_payment_id,
                  razorpaySignature: payResp.razorpay_signature,
                }),
              });
              verified = vr.ok;
            } catch {
              verified = false;
            }
            if (!verified) {
              // Money may have been taken; the server-side webhook will still settle it. Never claim "confirmed" here.
              const pending =
                lang === "hi"
                  ? "भुगतान की पुष्टि में देरी है। यदि राशि कटी है तो स्लॉट कुछ मिनट में अपने-आप पक्का हो जाएगा। संदर्भ: "
                  : "We couldn't confirm your payment yet. If you were charged, your slot confirms automatically within minutes. Ref: ";
              setError(`${pending}${json.bookingRef}`);
              toast.info(`${pending}${json.bookingRef}`);
              setBusy(false);
              return;
            }

            const confirmed: BookingReceipt = {
              bookingRef: json.bookingRef!,
              slotDate: selectedDate,
              slotTime: selectedTime,
              channel,
              topic: topicLabel,
              mode: "PRIORITY_PAID",
              paidAmountInr: json.amountInr ?? tokenInr,
              message:
                lang === "hi"
                  ? `₹${json.amountInr ?? tokenInr} टोकन सहित आपका प्राथमिकता स्लॉट सुनिश्चित हो गया है।`
                  : `Priority slot confirmed with ₹${json.amountInr ?? tokenInr} token payment.`,
            };
            setReceipt(confirmed);
            toast.success(confirmed.message);
            setBusy(false);
          },
          modal: {
            ondismiss: () => {
              setBusy(false);
              toast.info(
                lang === "hi"
                  ? "भुगतान अपूर्ण रहा — आपका अनुरोध नंबर सुरक्षित है।"
                  : "Checkout closed before payment — your slot reference is saved."
              );
            },
          },
        });
        keepBusyForModal = true;
        rzp.open();
        return;
      }

      const confirmed: BookingReceipt = {
        bookingRef: json.bookingRef,
        slotDate: selectedDate,
        slotTime: selectedTime,
        channel,
        topic: topicLabel,
        mode: json.mode ?? "FREE_CALLBACK",
        message: json.message ?? "Consultation slot reserved.",
      };
      setReceipt(confirmed);
      toast.success(
        lang === "hi" ? `स्लॉट बुक: ${json.bookingRef}` : `Slot reserved (${json.bookingRef})`
      );
    } catch {
      const msg = lang === "hi" ? "नेटवर्क त्रुटि। पुनः प्रयास करें।" : "Network error while booking slot.";
      setError(msg);
      toast.error(msg);
    } finally {
      if (!keepBusyForModal) setBusy(false);
    }
  }

  if (receipt) {
    const chLabel =
      receipt.channel === "whatsapp_video"
        ? lang === "hi"
          ? "व्हाट्सएप वीडियो कॉल"
          : "WhatsApp Video Call"
        : lang === "hi"
          ? "15-मिनट फ़ोन कॉल"
          : "15-Min Phone Call";
    const waText = encodeURIComponent(
      `Namaste JustShadi Rohini Desk,\nSlot Ref: ${receipt.bookingRef}\nCaller: ${name} (${mobile})\nIST Slot: ${receipt.slotDate} at ${receipt.slotTime}\nMode: ${chLabel}\nTopic: ${receipt.topic}${
        attachedKundli && attachReport ? `\nKundli: ${attachedKundli.title} (${attachedKundli.summaryLine})` : ""
      }`
    );

    return (
      <div
        id={id}
        className="rounded-3xl border border-gold/55 bg-cream p-6 sm:p-8 shadow-lift space-y-5"
      >
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-emerald-700" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-gold-dark">
              {lang === "hi" ? "परामर्श समय सुनिश्चित" : "15-Min IST Slot Confirmed"}
            </p>
            <h3 className="font-serif text-2xl font-bold text-maroon-deep mt-0.5">
              {lang === "hi" ? "आपका स्लॉट बुक हो गया है" : "Your Family Session is Reserved"}
            </h3>
            <p className="text-xs text-ink-muted mt-1">{receipt.message}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl border border-maroon/12 bg-ivory p-4 text-xs">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-ink-muted font-bold">
              {lang === "hi" ? "बुकिंग संदर्भ" : "Reference"}
            </span>
            <strong className="font-mono text-sm text-maroon-deep">{receipt.bookingRef}</strong>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-ink-muted font-bold">
              {lang === "hi" ? "दिनांक व समय" : "Date & Time"}
            </span>
            <strong className="text-maroon-deep tabular-nums">
              {receipt.slotDate} · {receipt.slotTime} IST
            </strong>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-ink-muted font-bold">
              {lang === "hi" ? "माध्यम" : "Channel"}
            </span>
            <strong className="text-maroon-deep">{chLabel}</strong>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-ink-muted font-bold">
              {lang === "hi" ? "स्थिति" : "Priority"}
            </span>
            <strong className="text-emerald-800">
              {receipt.paidAmountInr
                ? `Paid ₹${receipt.paidAmountInr}`
                : receipt.mode.includes("PRIORITY")
                  ? lang === "hi"
                    ? "प्राथमिकता आरक्षित"
                    : "Priority Token"
                  : lang === "hi"
                    ? "निःशुल्क कॉलबैक"
                    : "Free Callback"}
            </strong>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`${BRAND_INFO.whatsappHref}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold hover:bg-emerald-900 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{lang === "hi" ? "व्हाट्सएप पर रसीद भेजें →" : "Confirm on WhatsApp Desk →"}</span>
          </a>
          <button
            type="button"
            onClick={() => setReceipt(null)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-maroon/20 bg-white text-xs font-semibold text-maroon-deep hover:border-gold transition-colors"
          >
            {lang === "hi" ? "नया समय बदलें" : "Book Another Slot"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      id={id}
      className="rounded-3xl border border-gold/45 bg-cream p-5 sm:p-7 shadow-lift space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-maroon/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-gold-dark">
            <Calendar className="w-3.5 h-3.5" />
            <span>{lang === "hi" ? "लाइव IST अपॉइंटमेंट कैलेंडर" : "Live IST Consultation Calendar"}</span>
          </div>
          <h3 className="font-serif text-xl sm:text-2xl font-bold text-maroon-deep mt-0.5">
            {lang === "hi"
              ? "पं. संतोष शास्त्री एवं मैचमेकर से 15-मिनट स्लॉट चुनें"
              : "Pick a 15-Min Pandit Ji or Matchmaker Slot"}
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-ivory-deep border border-gold/40 px-3 py-1 text-[11px] font-semibold text-maroon-deep">
          <Clock className="w-3.5 h-3.5 text-gold-dark" /> IST (Asia/Kolkata)
        </span>
      </div>

      {/* Attached Kundli Banner when opened from /kundli-matching */}
      {attachedKundli && (
        <div className="rounded-2xl border border-gold/55 bg-ivory p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div>
            <div className="font-bold text-maroon-deep flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{attachedKundli.title}</span>
              {attachedKundli.scoreLabel && (
                <span className="px-2 py-0.5 rounded-full bg-maroon-deep text-gold-soft text-[10px] font-bold">
                  {attachedKundli.scoreLabel}
                </span>
              )}
            </div>
            <p className="text-ink-muted mt-0.5">{attachedKundli.summaryLine}</p>
          </div>
          <label className="inline-flex items-center gap-2 font-semibold text-maroon-deep cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={attachReport}
              onChange={(e) => setAttachReport(e.target.checked)}
              className="h-4 w-4 accent-maroon rounded"
            />
            <span>{lang === "hi" ? "सारांश संलग्न करें" : "Attach report to slot"}</span>
          </label>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-5">
        {/* Step 1: Channel & Topic */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              {lang === "hi" ? "1. परामर्श माध्यम चुनें" : "1. Consultation Format"}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {CONSULTATION_CHANNELS.map((c) => {
                const active = channel === c.id;
                const Icon = c.id === "whatsapp_video" ? Video : PhoneCall;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setChannel(c.id)}
                    className={`relative rounded-xl border p-2.5 text-left transition-colors min-h-[54px] ${
                      active
                        ? "border-maroon-deep bg-maroon-deep text-ivory shadow-sm"
                        : "border-maroon/15 bg-white text-maroon-deep hover:border-gold"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`ch-${channelPillId}`}
                        transition={{ type: "spring", stiffness: 400, damping: 32 }}
                        className="sr-only"
                      />
                    )}
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? "text-gold-soft" : "text-gold-dark"}`} />
                      <span className="truncate">{lang === "hi" ? c.hi : c.en}</span>
                    </div>
                    <div className={`text-[10px] mt-0.5 ${active ? "text-ivory/80" : "text-ink-muted"}`}>
                      {lang === "hi" ? c.subHi : c.subEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`topic-${channelPillId}`} className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              {lang === "hi" ? "2. मुख्य विषय" : "2. Discussion Focus"}
            </label>
            <select
              id={`topic-${channelPillId}`}
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              className="w-full min-h-[54px] rounded-xl border border-maroon/20 bg-white px-3 text-xs sm:text-sm font-semibold text-maroon-deep"
            >
              {CONSULTATION_TOPICS.map((t) => (
                <option key={t.id} value={t.id}>
                  {lang === "hi" ? t.hi : t.en} ({t.durationMin}m)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Step 2: 7-Day Date Strip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              {lang === "hi" ? "3. दिनांक चुनें (आगामी 7 दिन · IST)" : "3. Select Date (Next 7 Days · IST)"}
            </span>
            {activeDay && (
              <span className="text-[11px] font-semibold text-emerald-800">
                {activeDay.availableCount} {lang === "hi" ? "स्लॉट उपलब्ध" : "slots open"}
              </span>
            )}
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
            {days.length === 0
              ? Array.from({ length: 7 }, (_, idx) => (
                  <div
                    key={idx}
                    aria-hidden="true"
                    className="min-h-[60px] rounded-xl border border-maroon/10 bg-ivory animate-pulse"
                  />
                ))
              : days.map((d) => {
                  const active = d.dateIso === selectedDate;
                  const noSlots = d.availableCount === 0;
                  const tag = d.isToday
                    ? lang === "hi"
                      ? "आज"
                      : "Today"
                    : d.isTomorrow
                      ? lang === "hi"
                        ? "कल"
                        : "Tmrw"
                      : lang === "hi"
                        ? d.weekdayHi
                        : d.weekdayEn;
                  return (
                    <button
                      key={d.dateIso}
                      type="button"
                      disabled={noSlots}
                      aria-pressed={active}
                      onClick={() => onSelectDay(d)}
                      className={`rounded-xl border py-2 px-1.5 text-center transition-all min-h-[60px] ${
                        noSlots
                          ? "border-maroon/10 bg-ivory/60 text-ink-muted/50 cursor-not-allowed"
                          : active
                            ? "border-gold bg-maroon-deep text-ivory shadow-sm"
                            : "border-maroon/15 bg-white text-maroon-deep hover:border-gold"
                      }`}
                    >
                      <div className={`text-[11px] font-bold uppercase ${active ? "text-gold-soft" : "text-gold-dark"}`}>
                        {tag}
                      </div>
                      <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5">
                        {lang === "hi" ? d.dateShortHi : d.dateShortEn}
                      </div>
                    </button>
                  );
                })}
          </div>
        </div>

        {/* Step 3: Time Slots (rendered in same 6-col grid skeleton before mount for zero CLS) */}
        <div className="space-y-2">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted">
            {lang === "hi" ? "4. 15-मिनट IST समय चुनें" : "4. Choose 15-Min IST Window"}
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
            {activeDay
              ? activeDay.slots.map((s) => {
                  const active = selectedTime === s.label;
                  const isTaken = (taken[activeDay.dateIso] ?? []).includes(s.label);
                  const blocked = !s.available || isTaken;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={blocked}
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedTime(s.label);
                        setError("");
                      }}
                      className={`min-h-[42px] rounded-xl border px-2 py-1.5 text-xs font-bold tabular-nums transition-all ${
                        blocked
                          ? "border-maroon/10 bg-ivory/60 text-ink-muted/45 line-through cursor-not-allowed"
                          : active
                            ? "border-gold bg-gold/25 text-maroon-deep ring-2 ring-gold-dark/50"
                            : "border-maroon/15 bg-white text-maroon-deep hover:border-gold"
                      }`}
                    >
                      {s.label}
                    </button>
                  );
                })
              : Array.from({ length: 12 }, (_, idx) => (
                  <div
                    key={idx}
                    aria-hidden="true"
                    className="min-h-[42px] rounded-xl border border-maroon/10 bg-ivory animate-pulse"
                  />
                ))}
          </div>
        </div>

        {/* Step 4: Caller Details & Optional ₹251 Priority Toggle */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label htmlFor={`cn-${channelPillId}`} className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
              {lang === "hi" ? "परिवार / संपर्क नाम *" : "Family / Caller Name *"}
            </label>
            <input
              id={`cn-${channelPillId}`}
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={lang === "hi" ? "जैसे राजेश शर्मा" : "e.g. Rajesh Sharma"}
              className="w-full min-h-[44px] rounded-xl border border-maroon/20 bg-white px-3 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor={`cm-${channelPillId}`} className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
              {lang === "hi" ? "मोबाइल / व्हाट्सएप *" : "Indian Mobile / WhatsApp *"}
            </label>
            <input
              id={`cm-${channelPillId}`}
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="9811XXXXXX"
              className="w-full min-h-[44px] rounded-xl border border-maroon/20 bg-white px-3 text-sm text-ink tabular-nums"
            />
          </div>
          <div>
            <label htmlFor={`cc-${channelPillId}`} className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
              {lang === "hi" ? "शहर (वैकल्पिक)" : "City (Optional)"}
            </label>
            <input
              id={`cc-${channelPillId}`}
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={lang === "hi" ? "रोहिणी, नई दिल्ली" : "New Delhi / Gurugram"}
              className="w-full min-h-[44px] rounded-xl border border-maroon/20 bg-white px-3 text-sm text-ink"
            />
          </div>
        </div>

        <div>
          <label htmlFor={`cnot-${channelPillId}`} className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1">
            {lang === "hi" ? "संक्षिप्त प्रश्न या जन्म विवरण (वैकल्पिक)" : "Brief Note or Birth Question (Optional)"}
          </label>
          <input
            id={`cnot-${channelPillId}`}
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              lang === "hi"
                ? "जैसे मांगलिक शंका / नवम्बर विवाह मुहूर्त पूछना है"
                : "e.g. Check Nadi exception & Oct/Nov Vivah Muhurat"
            }
            className="w-full min-h-[42px] rounded-xl border border-maroon/20 bg-white px-3 text-sm text-ink"
          />
        </div>

        {/* Optional Priority ₹251 Token Toggle (Default Free) */}
        <label className="flex items-start gap-3 rounded-2xl border border-gold/45 bg-ivory p-3.5 cursor-pointer hover:border-gold transition-colors">
          <input
            type="checkbox"
            checked={wantsPriorityToken}
            onChange={(e) => setWantsPriorityToken(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-maroon rounded shrink-0"
          />
          <div className="text-xs leading-relaxed">
            <div className="font-bold text-maroon-deep flex items-center gap-1.5 flex-wrap">
              <NakshatraAstrolabeEmblem size={15} />
              <span>
                {lang === "hi"
                  ? `प्राथमिकता स्लॉट टोकन (वैकल्पिक · ₹${tokenInr} Razorpay)`
                  : `Priority Reserved Token (Optional · ₹${tokenInr} Razorpay)`}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-cream border border-gold/40 text-gold-dark">
                {lang === "hi" ? "डिफ़ॉल्ट निःशुल्क ₹0 है" : "Default is Free Callback ₹0"}
              </span>
            </div>
            <p className="text-ink-muted mt-0.5">
              {lang === "hi"
                ? "बिना कतार सुनिश्चित समय एवं लिखित उपाय सारांश के लिए वैकल्पिक टोकन (या सामान्य निःशुल्क कॉलबैक हेतु अनचेक रखें)।"
                : "Lock exact on-time calling slot + written PDF summary via Razorpay/UPI, or keep unchecked for our standard Free 15-min callback."}
            </p>
          </div>
        </label>

        {wantsPriorityToken && (
          <label className="block text-xs">
            <span className="block font-semibold text-maroon-deep mb-1">
              {lang === "hi" ? "बिलिंग राज्य (रसीद के लिए)" : "Billing state (for your receipt)"}
            </span>
            <select
              value={billingState}
              onChange={(e) => setBillingState(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-maroon/20 bg-white text-base sm:text-xs"
            >
              <option value="">{lang === "hi" ? "राज्य चुनें" : "Select state"}</option>
              {GST_STATES.map((st) => (
                <option key={st.code} value={st.code}>{st.name}</option>
              ))}
            </select>
          </label>
        )}

        <label className="flex items-start gap-3 text-xs text-ink-muted cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-maroon rounded shrink-0"
            required
          />
          <span>
            {lang === "hi"
              ? "मैं सहमत हूँ कि JustShadi रोहिणी डेस्क इस परामर्श हेतु मुझे इस नंबर पर कॉल/WhatsApp कर सकता है।"
              : "I agree that the JustShadi Rohini Desk may call / WhatsApp me on this number for this consultation."}
          </span>
        </label>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="text-[11px] text-ink-muted">
            {lang === "hi"
              ? "गोपनीयता: फ़ोन नंबर केवल परामर्श हेतु उपयोग होता है।"
              : "Family Privacy: Your number stays strictly with Rohini Desk."}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="btn-shimmer inline-flex items-center justify-center gap-2 min-h-[48px] px-7 py-3 rounded-xl bg-maroon-deep text-ivory text-sm font-bold hover:bg-maroon transition-colors shadow-sm disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{lang === "hi" ? "बुक हो रहा है..." : "Reserving Slot..."}</span>
              </>
            ) : wantsPriorityToken ? (
              <span>{lang === "hi" ? `प्राथमिकता स्लॉट बुक करें · ₹${tokenInr} →` : `Reserve Priority Slot · ₹${tokenInr} →`}</span>
            ) : (
              <span>{lang === "hi" ? "15-मिनट निःशुल्क स्लॉट बुक करें →" : "Reserve 15-Min Free Slot →"}</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
