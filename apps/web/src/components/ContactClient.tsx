"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BRAND_INFO } from "@justshadi/shared";
import { Phone, MessageSquare, MapPin, Clock, Mail } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useLanguage } from "@/components/LanguageContext";

export function ContactClient() {
  const { toast } = useToast();
  const { lang } = useLanguage();
  const isHi = lang === "hi";
  const [status, setStatus] = useState<"idle" | "sending" | "ok" | "err">("idle");
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    setStatus("sending");
    setMsg("");
    const fd = new FormData(formEl);
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "contact",
          name: fd.get("name"),
          mobile: fd.get("mobile"),
          email: fd.get("email"),
          topic: fd.get("topic"),
          message: fd.get("message"),
          acceptedPrivacy: fd.get("acceptedPrivacy") === "on",
          website: "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const m = json.error ?? "Please verify all required fields.";
        setStatus("err");
        setMsg(m);
        toast.error(m);
        return;
      }
      const okMsg = "Message received! Our Rohini desk replies within 2 working hours.";
      setStatus("ok");
      setMsg(okMsg);
      toast.success(okMsg);
      formEl.reset();
    } catch {
      const m = "Network error. Please call 011-41424098.";
      setStatus("err");
      setMsg(m);
      toast.error(m);
    }
  }

  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-maroon-deep jali text-ivory rounded-3xl p-8 space-y-5 shadow-lift">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">{isHi ? "लिखें या मिलें" : "Write or Visit Us"}</span>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white">{isHi ? `${BRAND_INFO.brandName} से संपर्क करें` : `Contact ${BRAND_INFO.brandName}`}</h1>
          <p className="text-sm text-ivory/80 leading-relaxed">
            {isHi ? `संचालित: ${BRAND_INFO.legalEntity}। हमारे रोहिणी परामर्श केंद्र आएँ या नीचे सीधे संदेश भेजें।` : `Operated by ${BRAND_INFO.legalEntity}. Walk into our Rohini advisory centre or reach out directly below.`}
          </p>
          <div className="text-xs space-y-3 text-ivory/85 pt-2 border-t border-gold/20">
            <div className="flex items-start gap-2.5"><MapPin className="w-4 h-4 text-gold-soft shrink-0 mt-0.5" /> <span>{BRAND_INFO.officeAddress}</span></div>
            <div className="flex items-center gap-2.5"><Phone className="w-4 h-4 text-gold-soft shrink-0" /> <a href={BRAND_INFO.phoneHref} className="hover:text-gold-soft">{BRAND_INFO.phoneDisplay}</a></div>
            <div className="flex items-center gap-2.5"><MessageSquare className="w-4 h-4 text-gold-soft shrink-0" /> <a href={BRAND_INFO.whatsappHref} className="hover:text-gold-soft">{isHi ? "व्हाट्सएप" : "WhatsApp"} {BRAND_INFO.whatsappDisplay}</a></div>
            <div className="flex items-center gap-2.5"><Mail className="w-4 h-4 text-gold-soft shrink-0" /> <span>{BRAND_INFO.supportEmail}</span></div>
            <div className="flex items-center gap-2.5"><Clock className="w-4 h-4 text-gold-soft shrink-0" /> <span>{BRAND_INFO.hoursIst}</span></div>
          </div>
        </div>

        <form onSubmit={onSubmit} className="lg:col-span-7 bg-cream border border-gold/40 rounded-3xl p-6 sm:p-8 space-y-4 shadow-card text-sm">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">{isHi ? "पूछताछ / संदेश भेजें" : "Send an Enquiry"}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ct-name" className="block text-xs font-semibold mb-1">{isHi ? "पूरा नाम *" : "Full name *"}</label>
              <input id="ct-name" name="name" autoComplete="name" required placeholder={isHi ? "पूरा नाम" : "Full name"} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="ct-mob" className="block text-xs font-semibold mb-1">{isHi ? "10-अंकीय मोबाइल" : "10-digit mobile"}</label>
              <input id="ct-mob" name="mobile" type="tel" inputMode="numeric" autoComplete="tel" placeholder={isHi ? "10 अंकों का मोबाइल नंबर" : "10-digit mobile"} className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ct-email" className="block text-xs font-semibold mb-1">{isHi ? "ईमेल पता" : "Email address"}</label>
              <input id="ct-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white" />
            </div>
            <div>
              <label htmlFor="ct-topic" className="block text-xs font-semibold mb-1">{isHi ? "पूछताछ विषय" : "Enquiry topic"}</label>
              <select id="ct-topic" name="topic" className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-maroon/20 bg-white">
                <option value="General enquiry">{isHi ? "सामान्य पूछताछ" : "General enquiry"}</option>
                <option value="Personalised Matchmaking">{isHi ? "व्यक्तिगत मैचमेकिंग" : "Personalised Matchmaking"}</option>
                <option value="JustShadi Elite">{isHi ? "JustShadi एलीट" : "JustShadi Elite"}</option>
                <option value="Pandit Ji Consultation">{isHi ? "पंडित जी परामर्श" : "Pandit Ji Consultation"}</option>
                <option value="Grievance / Data Privacy">{isHi ? "शिकायत / गोपनीयता सहायता" : "Grievance / Data Privacy"}</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="ct-msg" className="block text-xs font-semibold mb-1">{isHi ? "हम आपकी किस प्रकार सहायता कर सकते हैं? *" : "How can we help? *"}</label>
            <textarea id="ct-msg" name="message" rows={4} required placeholder={isHi ? "अपनी पसंदीदा सेवा, समय या प्रश्न लिखें" : "Share your preferred service, timing or question"} className="w-full px-3.5 py-2.5 rounded-xl border border-maroon/20 bg-white" />
          </div>
          <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
            <input type="checkbox" name="acceptedPrivacy" required className="mt-0.5 w-4 h-4 accent-maroon shrink-0" />
            <span>
              {isHi ? (
                <>
                  मैं <Link href="/privacy" className="underline text-maroon">DPDP गोपनीयता नीति</Link> के अनुसार {BRAND_INFO.brandName} द्वारा संपर्क किए जाने की सहमति देता/देती हूँ।
                </>
              ) : (
                <>
                  I consent to {BRAND_INFO.brandName} contacting me regarding this enquiry per the{" "}
                  <Link href="/privacy" className="underline text-maroon">DPDP Privacy Policy</Link>.
                </>
              )}
            </span>
          </label>
          {msg && (
            <p role="status" aria-live="polite" className={`text-xs font-semibold p-3 rounded-xl ${status === "err" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>
              {msg}
            </p>
          )}
          <button
            type="submit"
            disabled={status === "sending"}
            className="min-h-[48px] px-7 py-3 rounded-xl bg-maroon-deep text-ivory font-bold text-sm hover:bg-maroon transition-colors disabled:opacity-60"
          >
            {status === "sending" ? (isHi ? "भेजा जा रहा है..." : "Sending...") : (isHi ? "संदेश भेजें →" : "Send Message →")}
          </button>
        </form>
      </div>
    </div>
  );
}
