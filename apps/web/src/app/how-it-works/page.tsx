import React from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, EyeOff, MessageCircle, ShieldAlert, Users } from "lucide-react";
import { Bi } from "@/components/Bilingual";

export const metadata = {
  title: "How JustShadi Works | Progressive Sign-Up, 6-Matrix Match & Family Mode",
  description:
    "Four clear steps from 45-second free sign-up and Blue-Shield verification to 6-Matrix matching, bilingual Kundli checks & Family Mode co-management.",
  alternates: { canonical: "/how-it-works" },
};

const STEPS = [
  {
    title: "Register in 45 seconds",
    hiTitle: "45 सेकंड में पंजीकरण",
    body: "Start with seven core details and your consent. The legal ages (18 for brides, 21 for grooms) are checked for you.",
    hiBody: "केवल सात मुख्य जानकारियों और अपनी सहमति से शुरुआत करें। कानूनी विवाह आयु (वधू 18, वर 21) स्वतः सुनिश्चित होती है।",
    detail: ["Free to create", "Confirm your mobile by OTP", "Add height, gotra and career when you are ready"],
    hiDetail: ["पूर्णतः निःशुल्क खाता", "मोबाइल OTP द्वारा त्वरित पुष्टि", "कद, गोत्र व करियर विवरण सुविधानुसार जोड़ें"],
    img: "/images/step-01-graphic.webp",
    alt: "A registration notebook, pen and pocket watch",
  },
  {
    title: "Discover with six kinds of fit",
    hiTitle: "छह मैट्रिक्स पर सटीक मिलान",
    body: "Swipe through suggestions or filter by gotra, height, weight, city, career, diet and 36-Guna compatibility.",
    hiBody: "गोत्र, कद, वज़न, शहर, करियर, खान-पान व 36-गुण कुंडली अनुकूलता के आधार पर रिश्ते स्वाइप या फ़िल्टर करें।",
    detail: ["Same-gotra matches can be excluded", "Each profile shows why it matches", "Shortlist to compare later"],
    hiDetail: ["समान गोत्र प्रोफ़ाइल स्वतः हटाने की सुविधा", "प्रत्येक प्रोफ़ाइल पर मिलान का कारण स्पष्ट दिखता है", "तुलना हेतु शॉर्टलिस्ट सहेजें"],
    img: "/images/step-02-graphic.webp",
    alt: "A blue verification shield with two rings",
  },
  {
    title: "Review together as a family",
    hiTitle: "पूरे परिवार के साथ समीक्षा",
    body: "Parents and siblings can join with their own login, shortlist with you and read the Kundli charts side by side.",
    hiBody: "माता-पिता व भाई-बहन अलग लॉगिन से जुड़कर रिश्ते शॉर्टलिस्ट कर सकते हैं और साथ में कुंडली देख सकते हैं।",
    detail: ["You choose what each person can do", "No shared passwords", "North and South Indian charts"],
    hiDetail: ["प्रत्येक अभिभावक के अधिकार आपके हाथ में", "पासवर्ड साझा करने की आवश्यकता नहीं", "उत्तर व दक्षिण भारतीय कुंडली प्रारूप"],
    img: "/images/step-03-graphic.webp",
    alt: "A Kundli board and a small mandap arch",
  },
  {
    title: "Talk only after a yes",
    hiTitle: "आपसी सहमति के बाद ही संवाद",
    body: "Private chat opens once an interest is accepted. Our Rohini desk is there when you want help arranging a meeting.",
    hiBody: "दोनों पक्षों द्वारा रुचि स्वीकार करने पर ही निजी चैट खुलती है। भेंट व्यवस्था में हमारा रोहिणी डेस्क सहयोग करता है।",
    detail: ["Contact details stay private until then", "Block or report at any time", "Phone and walk-in support"],
    hiDetail: ["संपर्क विवरण पूर्णतः गोपनीय रहते हैं", "कभी भी ब्लॉक या रिपोर्ट करने का विकल्प", "फ़ोन व कार्यालय द्वारा प्रत्यक्ष सहायता"],
    img: "/images/hero-story-couple.webp",
    alt: "A couple in wedding dress",
  },
];

const PROMISES = [
  { icon: BadgeCheck, title: "Blue-Shield check", hiTitle: "ब्लू-शील्ड जाँच", body: "Our team reviews ID documents before a profile carries the badge.", hiBody: "बैज मिलने से पहले हमारी टीम सरकारी दस्तावेज़ों का परीक्षण करती है।" },
  { icon: EyeOff, title: "Private by default", hiTitle: "जन्मजात गोपनीयता", body: "Members see only your first initial and surname, and photos are watermarked.", hiBody: "सदस्य केवल प्रथम अक्षर व उपनाम देखते हैं; फ़ोटो वॉटरमार्क रहते हैं।" },
  { icon: Users, title: "Family included", hiTitle: "परिवार साथ-साथ", body: "Separate logins for the people who decide with you.", hiBody: "माता-पिता व अभिभावकों के लिए अलग सुरक्षित लॉगिन।" },
  { icon: MessageCircle, title: "Consent first", hiTitle: "सहमति सर्वोपरि", body: "No one can message you before an interest is accepted.", hiBody: "रुचि स्वीकार होने से पहले कोई संदेश नहीं भेज सकता।" },
  { icon: ShieldAlert, title: "Block and report", hiTitle: "ब्लॉक व रिपोर्ट", body: "One tap hides a profile and tells our safety desk.", hiBody: "एक टैप में अनचाही प्रोफ़ाइल छिपाएँ व सुरक्षा टीम को सूचित करें।" },
];

export default function HowItWorksPage() {
  return (
    <div className="bg-ivory min-h-[82vh]">
      <header className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-10 text-center">
        <span className="text-xs font-bold uppercase tracking-widest text-gold-dark">
          <Bi en="Four simple steps" hi="चार सरल चरण" />
        </span>
        <h1 className="font-serif text-4xl sm:text-5xl font-bold text-maroon-deep mt-2 text-balance">
          <Bi en="How JustShadi Unites Families" hi="JustShadi परिवारों को कैसे जोड़ता है" />
        </h1>
        <p className="text-sm sm:text-base text-ink-muted mt-3 leading-relaxed">
          <Bi
            en="From your first details to a meeting both families are happy with, you stay in control of what is shared and when."
            hi="प्रथम परिचय से दोनों परिवारों की सहमति से भेंट तक, हर जानकारी का नियंत्रण पूर्णतः आपके पास रहता है।"
          />
        </p>
      </header>

      <ol className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8 md:space-y-12">
        {STEPS.map((s, i) => (
          <li key={s.title} className="grid md:grid-cols-2 gap-6 md:gap-12 items-center">
            <div className={`relative aspect-[4/3] rounded-t-[999px] rounded-b-3xl overflow-hidden border border-gold/50 bg-cream shadow-card max-w-md w-full mx-auto ${i % 2 ? "md:order-2" : ""}`}>
              <Image src={s.img} alt={s.alt} fill sizes="(max-width: 768px) 92vw, 450px" className="object-cover" />
            </div>
            <div>
              <span aria-hidden="true" className="font-serif text-6xl font-bold text-gold-dark leading-none">0{i + 1}</span>
              <h2 className="font-serif text-3xl font-bold text-maroon-deep mt-2"><Bi en={s.title} hi={s.hiTitle} /></h2>
              <p className="text-sm text-ink-muted mt-2 leading-relaxed"><Bi en={s.body} hi={s.hiBody} /></p>
              <ul className="mt-4 space-y-2 text-sm">
                {s.detail.map((d, j) => (
                  <li key={d} className="flex items-start gap-2.5">
                    <span aria-hidden="true" className="mt-2 w-1.5 h-1.5 rotate-45 bg-gold shrink-0" />
                    <span><Bi en={d} hi={s.hiDetail[j] ?? d} /></span>
                  </li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="promises" data-fx-dark="true" className="relative overflow-hidden bg-maroon-deep jali text-ivory mt-16 py-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <h2 id="promises" className="font-serif text-3xl font-bold text-white text-center">
            <Bi en="What protects you at every step" hi="हर कदम पर आपकी सुरक्षा का वादा" />
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {PROMISES.map(({ icon: Icon, title, hiTitle, body, hiBody }) => (
              <li key={title} className="rounded-2xl border border-gold/30 bg-white/5 p-4">
                <Icon className="w-5 h-5 text-gold-soft" aria-hidden="true" />
                <h3 className="font-serif text-lg font-bold text-white mt-2"><Bi en={title} hi={hiTitle} /></h3>
                <p className="text-xs text-ivory/80 mt-1 leading-relaxed"><Bi en={body} hi={hiBody} /></p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 text-center">
        <h2 className="font-serif text-3xl font-bold text-maroon-deep">
          <Bi en="Ready when your family is" hi="जब आपका परिवार तैयार हो, तब शुरुआत करें" />
        </h2>
        <div className="mt-5 flex flex-wrap justify-center gap-3 text-xs font-bold">
          <Link data-guest-only href="/register" className="min-h-[46px] px-7 rounded-full bg-maroon-deep text-ivory inline-flex items-center">
            <Bi en="Start Free Profile →" hi="निःशुल्क प्रोफ़ाइल शुरू करें →" />
          </Link>
          <Link data-member-only href="/app" className="min-h-[46px] px-7 rounded-full bg-maroon-deep text-ivory inline-flex items-center">
            <Bi en="Open Your Matches →" hi="अपने रिश्ते देखें →" />
          </Link>
          <Link href="/contact" className="min-h-[46px] px-7 rounded-full border border-maroon/25 bg-cream text-maroon-deep inline-flex items-center">
            <Bi en="Speak to our Rohini desk" hi="हमारे रोहिणी केंद्र से बात करें" />
          </Link>
        </div>
      </div>
    </div>
  );
}
