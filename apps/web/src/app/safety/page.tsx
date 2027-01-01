import React from "react";
import Link from "next/link";
import { ShieldCheck, Lock, UserCheck, AlertTriangle, Users, MapPin, IndianRupee, Search } from "lucide-react";
import { BRAND_INFO } from "@justshadi/shared";
import { Bi } from "@/components/Bilingual";

export const metadata = {
  title: "Trust, Safety & Privacy",
  description:
    "How JustShadi protects your photos and contact details, how to meet a match safely, and how to block or report someone.",
  alternates: { canonical: "/safety" },
};

const PROTECTIONS = [
  {
    icon: Lock,
    t: "Limited Public Details",
    hiT: "सीमित सार्वजनिक विवरण",
    d: "Others see only the first initial and surname. Employer names and contact numbers stay hidden until the privacy rules allow them.",
    hiD: "अन्य लोग केवल नाम का पहला अक्षर व उपनाम देखते हैं। कंपनी का नाम व फ़ोन नंबर पारिवारिक अनुमति के बाद ही खुलते हैं।",
  },
  {
    icon: UserCheck,
    t: "Verified Members",
    hiT: "सत्यापित सदस्य",
    d: "Mobile OTP verification, plus a masked Aadhaar or passport check by our Rohini moderators for the Blue-Shield badge.",
    hiD: "ब्लू-शील्ड बैज हेतु मोबाइल OTP के साथ हमारे रोहिणी मॉडरेटर द्वारा सरकारी पहचान पत्र का सुरक्षित सत्यापन।",
  },
  {
    icon: ShieldCheck,
    t: "Protected Photos",
    hiT: "वॉटरमार्क व सुरक्षित फ़ोटो",
    d: "Location data is removed from every upload, photos are watermarked, and private media cannot be opened without permission.",
    hiD: "प्रत्येक अपलोड से लोकेशन डेटा हटता है, वॉटरमार्क लगता है और बिना अनुमति निजी फ़ोटो नहीं खुलते।",
  },
  {
    icon: AlertTriangle,
    t: "Block, Report & 72h Takedown",
    hiT: "ब्लॉक, रिपोर्ट व त्वरित कार्रवाई",
    d: "Block anyone in one tap, or report a profile or chat to our safety desk.",
    hiD: "एक टैप में किसी को भी ब्लॉक करें या हमारे सुरक्षा डेस्क को संदिग्ध प्रोफ़ाइल व चैट की रिपोर्ट करें।",
  },
];

const MEETING_TIPS = [
  {
    icon: IndianRupee,
    t: "Never send money",
    hiT: "कभी धनराशि न भेजें",
    d: "No genuine match needs a loan, a customs fee, an investment or your OTP. Stop replying and report the profile.",
    hiD: "कोई भी सच्चा परिवार ऋण, शुल्क, निवेश या OTP नहीं माँगता। ऐसे किसी भी संदेश पर तुरंत रिपोर्ट करें।",
  },
  {
    icon: Search,
    t: "Check before you commit",
    hiT: "निर्णय से पहले पूर्ण पुष्टि करें",
    d: "Speak on video, ask to meet the family, and confirm the job, education and marital history independently.",
    hiD: "परिवार से भेंट करें, संवाद करें और शिक्षा, कार्यस्थल व पृष्ठभूमि की स्वतंत्र पुष्टि अवश्य करें।",
  },
  {
    icon: MapPin,
    t: "Meet in a public place",
    hiT: "सार्वजनिक स्थान पर मिलें",
    d: "For a first meeting choose a busy venue, arrange your own transport and keep your home address private.",
    hiD: "प्रथम भेंट के लिए सुरक्षित सार्वजनिक स्थान चुनें, स्वयं का वाहन उपयोग करें और घर का पता निजी रखें।",
  },
  {
    icon: Users,
    t: "Tell someone you trust",
    hiT: "परिवार को साथ रखें",
    d: "Share who you are meeting, where and when. Family Mode lets parents follow the journey with you.",
    hiD: "भेंट के समय व स्थान की जानकारी परिवार को दें। फ़ैमिली मोड से माता-पिता हर कदम पर साथ रहते हैं।",
  },
];

export default function SafetyPage() {
  return (
    <div className="py-12 bg-ivory min-h-[82vh]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="bg-maroon-deep jali text-ivory rounded-3xl p-8 sm:p-10 shadow-lift space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-gold-soft">
            <Bi en="Safety Standards" hi="सुरक्षा मानक" />
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-bold text-white">
            <Bi en="Your Family's Safety Comes First" hi="आपके परिवार की सुरक्षा सर्वोपरि है" />
          </h1>
          <p className="text-sm sm:text-base text-ivory/85 max-w-2xl">
            <Bi
              en="How we protect your photos and contact details, and how to stay safe while you get to know someone."
              hi="हम आपकी फ़ोटो व संपर्क विवरण कैसे सुरक्षित रखते हैं, और नए परिवार से परिचय के समय क्या सावधानियाँ रखें।"
            />
          </p>
        </div>

        <section aria-labelledby="protect" className="space-y-4">
          <h2 id="protect" className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">
            <Bi en="What we protect" hi="हमारी सुरक्षा प्रणाली" />
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            {PROTECTIONS.map(({ icon: Icon, t, hiT, d, hiD }) => (
              <div key={t} className="bg-cream border border-gold/35 rounded-3xl p-6 space-y-2 shadow-card">
                <Icon aria-hidden="true" className="w-6 h-6 text-gold-dark" />
                <h3 className="font-serif text-2xl font-bold text-maroon-deep"><Bi en={t} hi={hiT} /></h3>
                <p className="text-ink-muted leading-relaxed"><Bi en={d} hi={hiD} /></p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="meet" className="space-y-4">
          <h2 id="meet" className="font-serif text-2xl sm:text-3xl font-bold text-maroon-deep">
            <Bi en="Getting to know someone safely" hi="सुरक्षित पारिवारिक परिचय हेतु सुझाव" />
          </h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            {MEETING_TIPS.map(({ icon: Icon, t, hiT, d, hiD }) => (
              <li key={t} className="flex gap-4 bg-cream border border-maroon/12 rounded-2xl p-5">
                <span aria-hidden="true" className="shrink-0 w-10 h-10 rounded-full bg-maroon-deep text-gold-soft inline-flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </span>
                <span>
                  <strong className="block font-serif text-lg text-maroon-deep"><Bi en={t} hi={hiT} /></strong>
                  <span className="text-ink-muted leading-relaxed"><Bi en={d} hi={hiD} /></span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="report" className="bg-maroon-deep jali text-ivory rounded-3xl p-7 sm:p-9 shadow-lift space-y-3">
          <h2 id="report" className="font-serif text-2xl sm:text-3xl font-bold text-white">
            <Bi en="Something feels wrong?" hi="यदि कोई बात संदिग्ध लगे?" />
          </h2>
          <p className="text-sm text-ivory/85 max-w-2xl">
            <Bi
              en={
                <>
                  Use Block or Report on the profile or chat, or write to our grievance officer at{" "}
                  <a className="underline text-gold-soft" href={`mailto:${BRAND_INFO.grievanceEmail}`}>{BRAND_INFO.grievanceEmail}</a>. If you have lost money or feel unsafe, call 112, or 1930 for online fraud, without waiting for us.
                </>
              }
              hi={
                <>
                  प्रोफ़ाइल या चैट में ब्लॉक/रिपोर्ट का उपयोग करें, या हमारे शिकायत अधिकारी को{" "}
                  <a className="underline text-gold-soft" href={`mailto:${BRAND_INFO.grievanceEmail}`}>{BRAND_INFO.grievanceEmail}</a> पर लिखें। आपात स्थिति में 112 या साइबर धोखाधड़ी हेतु 1930 पर कॉल करें।
                </>
              }
            />
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/legal" className="min-h-[44px] px-6 rounded-full bg-gold text-maroon-deep text-xs font-bold inline-flex items-center">
              <Bi en="Legal & Grievance Desk" hi="विधिक एवं शिकायत डेस्क" />
            </Link>
            <Link href="/contact" className="min-h-[44px] px-6 rounded-full border border-gold/60 text-ivory text-xs font-bold inline-flex items-center">
              <Bi en="Contact Us" hi="संपर्क करें" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
