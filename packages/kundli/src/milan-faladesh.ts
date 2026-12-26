/**
 * Milan Falādesh: a plain-language reading of a couple's Guna Milan, built from the scores themselves.
 * Traditional interpretation only. It makes no medical, fertility or lifespan statements.
 */
import type { FullKundliMatchReport } from "./advanced.ts";
import { PLANET_NAMES, type Bilingual } from "./faladesh.ts";
import type { PlanetKey } from "./ephemeris.ts";

export type MilanLevel = "good" | "middle" | "low";

export interface MilanKootaReading {
  key: string;
  title: Bilingual;
  score: number;
  max: number;
  level: MilanLevel;
  text: Bilingual;
}

export interface MilanPhaladesh {
  kootas: MilanKootaReading[];
  summary: { title: Bilingual; text: Bilingual }[];
}

const b = (en: string, hi: string): Bilingual => ({ en, hi });
const join = (...parts: Bilingual[]): Bilingual => b(parts.map((p) => p.en).join(" "), parts.map((p) => p.hi).join(" "));

/** What each koota looks at, then what a good, middle or low score traditionally suggests. */
const KOOTA_TEXT: Record<string, { about: Bilingual; good: Bilingual; middle: Bilingual; low: Bilingual }> = {
  varna: {
    about: b("Varna looks at your approach to work, duty and values.", "वर्ण कर्म, कर्तव्य और जीवन मूल्यों के प्रति दृष्टिकोण देखता है।"),
    good: b("Your values sit comfortably together, so decisions about work and duty are likely to feel fair to both.", "दोनों के जीवन मूल्य सहज रूप से मिलते हैं, इसलिए काम और कर्तव्य के निर्णय दोनों को न्यायपूर्ण लगेंगे।"),
    middle: b("Your values overlap in part; talk early about how duties will be shared.", "जीवन मूल्य आंशिक रूप से मिलते हैं; जिम्मेदारियां कैसे बंटेंगी, इस पर पहले ही बात कर लें।"),
    low: b("You may rank work and duty differently. Respect for each other's way of working matters most here.", "काम और कर्तव्य को लेकर प्राथमिकताएं अलग हो सकती हैं। एक-दूसरे के तरीके का सम्मान सबसे जरूरी है।"),
  },
  vashya: {
    about: b("Vashya looks at mutual attraction and the give and take between you.", "वश्य परस्पर आकर्षण और आपसी लेन-देन देखता है।"),
    good: b("Each of you can influence the other gently, which makes agreement easier.", "दोनों एक-दूसरे को सहज रूप से प्रभावित कर पाते हैं, जिससे सहमति आसान होती है।"),
    middle: b("Attraction is present; neither side should feel they must always give way.", "आकर्षण मौजूद है; ध्यान रहे कि किसी एक को हमेशा झुकना न पड़े।"),
    low: b("Agreement may need more patience. Decide important matters together rather than by habit.", "सहमति के लिए अधिक धैर्य चाहिए। महत्वपूर्ण निर्णय आदत से नहीं, साथ बैठकर लें।"),
  },
  tara: {
    about: b("Tara counts the birth stars from each other to judge the fortune of the pair.", "तारा दोनों के जन्म नक्षत्रों की आपसी गणना से जोड़ी का भाग्य देखता है।"),
    good: b("The stars support each other, traditionally a sign of goodwill and well-being together.", "नक्षत्र एक-दूसरे का साथ देते हैं, जिसे साथ रहने में शुभता और कल्याण का संकेत माना जाता है।"),
    middle: b("One direction of the count is favourable and the other is not, so support may feel uneven at times.", "एक ओर की गणना शुभ है और दूसरी नहीं, इसलिए कभी-कभी सहयोग असमान लग सकता है।"),
    low: b("Tradition advises extra care in timing big decisions. A Tara Shanti can be discussed with your Pandit Ji.", "बड़े निर्णयों के समय पर विशेष ध्यान देने की सलाह है। तारा शांति के विषय में पंडित जी से बात कर सकते हैं।"),
  },
  yoni: {
    about: b("Yoni looks at instinctive nature and closeness.", "योनि स्वाभाविक प्रकृति और निकटता देखती है।"),
    good: b("Your natures are comfortable with each other, which helps affection grow.", "दोनों की प्रकृति एक-दूसरे के साथ सहज है, जिससे स्नेह बढ़ने में मदद मिलती है।"),
    middle: b("Closeness grows with time; give each other room and speak openly about comfort.", "निकटता समय के साथ बढ़ती है; एक-दूसरे को समय दें और अपनी सहजता पर खुलकर बात करें।"),
    low: b("Your instincts differ. Patience, privacy and honest conversation matter more than speed.", "स्वाभाविक रुचियां अलग हैं। जल्दबाजी से अधिक धैर्य, निजता और सच्ची बातचीत जरूरी है।"),
  },
  maitri: {
    about: b("Graha Maitri looks at the friendship between your Moon sign lords, or how your minds meet.", "ग्रह मैत्री दोनों के राशि स्वामियों की मित्रता, यानी मन का मेल देखती है।"),
    good: b("Your ways of thinking are friendly, a strong base for conversation and trust.", "दोनों की सोच में मित्रता है, जो बातचीत और विश्वास की मजबूत नींव है।"),
    middle: b("You will agree on much and differ on some things; listen before answering.", "बहुत बातों पर सहमति होगी और कुछ पर भिन्नता; उत्तर देने से पहले सुनें।"),
    low: b("You may read the same situation differently. Say what you mean plainly and check what was heard.", "एक ही बात को दोनों अलग ढंग से समझ सकते हैं। अपनी बात साफ कहें और पूछें कि क्या समझा गया।"),
  },
  gana: {
    about: b("Gana looks at temperament: Deva, Manushya or Rakshasa.", "गण स्वभाव देखता है: देव, मनुष्य या राक्षस।"),
    good: b("Your temperaments suit each other, so daily life is likely to run smoothly.", "दोनों के स्वभाव मेल खाते हैं, इसलिए रोजमर्रा का जीवन सहज रहने की संभावना है।"),
    middle: b("Temperaments differ a little; agree on how to cool down after a disagreement.", "स्वभाव में थोड़ा अंतर है; मतभेद के बाद शांत होने का तरीका पहले से तय कर लें।"),
    low: b("Temper and pace can clash. Give each other space before discussing a sore point.", "क्रोध और गति में टकराव हो सकता है। संवेदनशील बात पर चर्चा से पहले एक-दूसरे को समय दें।"),
  },
  bhakoot: {
    about: b("Bhakoot looks at the distance between your Moon signs, linked with family life and money.", "भकूट दोनों की चंद्र राशियों का अंतर देखता है, जो पारिवारिक जीवन और धन से जुड़ा है।"),
    good: b("The signs are well placed, traditionally good for a settled home and shared finances.", "राशियों की स्थिति शुभ है, जिसे स्थिर घर और साझा आर्थिक जीवन के लिए अच्छा माना जाता है।"),
    middle: b("Family and money matters need some planning together.", "परिवार और धन के विषयों में मिलकर कुछ योजना बनानी होगी।"),
    low: b("This is Bhakoot Dosha. Agree clearly on money, family duties and where you will live.", "यह भकूट दोष है। धन, पारिवारिक कर्तव्य और निवास पर स्पष्ट सहमति बनाएं।"),
  },
  nadi: {
    about: b("Nadi carries the most points and compares the inner constitution given by the birth star.", "नाड़ी के सबसे अधिक अंक हैं और यह जन्म नक्षत्र से मिली आंतरिक प्रकृति की तुलना करती है।"),
    good: b("You have different Nadis, which tradition regards as very auspicious.", "दोनों की नाड़ी भिन्न है, जिसे परंपरा में बहुत शुभ माना जाता है।"),
    middle: b("Nadi is partly matched; ask your Pandit Ji to confirm.", "नाड़ी का मिलान आंशिक है; पंडित जी से पुष्टि कराएं।"),
    low: b("You share the same Nadi, which is Nadi Dosha. Please take it to your Pandit Ji before fixing the marriage. A routine health check is sensible for any couple.", "दोनों की नाड़ी समान है, यानी नाड़ी दोष। विवाह तय करने से पहले पंडित जी से विचार करें। सामान्य स्वास्थ्य जांच हर जोड़े के लिए उचित है।"),
  },
};

const CANCELLED: Record<"bhakoot" | "nadi", Bilingual> = {
  bhakoot: b("Bhakoot Dosha is present but cancelled by the friendship of your sign lords, so its effect is traditionally set aside.", "भकूट दोष है, पर राशि स्वामियों की मित्रता से निरस्त होता है, इसलिए परंपरा में इसका प्रभाव नहीं माना जाता।"),
  nadi: b("You share the same Nadi, but a recognised exception applies, so the dosha is treated as cancelled. Your Pandit Ji can confirm it.", "दोनों की नाड़ी समान है, पर शास्त्रीय अपवाद लागू होने से दोष निरस्त माना जाता है। पंडित जी से पुष्टि करा लें।"),
};

function overall(score: number): Bilingual {
  if (score >= 28) return b("This is a very high score. Traditionally the families can move ahead with confidence.", "यह बहुत ऊंचा अंक है। परंपरा के अनुसार परिवार विश्वास के साथ आगे बढ़ सकते हैं।");
  if (score >= 24) return b("This is a good score. The match is traditionally considered favourable.", "यह अच्छा अंक है। परंपरा में यह मिलान अनुकूल माना जाता है।");
  if (score >= 18) return b("This clears the traditional minimum of 18. Look at the lower-scoring kootas with care before deciding.", "यह पारंपरिक न्यूनतम 18 गुण से अधिक है। निर्णय से पहले कम अंक वाले कूटों पर ध्यान दें।");
  return b("This is below the traditional minimum of 18. Please sit with your Pandit Ji before going further; the full charts may show support that the points alone do not.", "यह पारंपरिक न्यूनतम 18 गुण से कम है। आगे बढ़ने से पहले पंडित जी के साथ विचार करें; पूरी कुंडली में वह सहारा हो सकता है जो केवल अंकों में नहीं दिखता।");
}

export function buildMilanPhaladesh(report: FullKundliMatchReport): MilanPhaladesh {
  const { baseMatch, porutham, groom, bride } = report;
  const kootas: MilanKootaReading[] = baseMatch.kootas.map((k) => {
    const text = KOOTA_TEXT[k.key]!;
    const ratio = k.max ? k.score / k.max : 0;
    const cancelled =
      (k.key === "nadi" && baseMatch.doshaSummary.nadiDosha && baseMatch.doshaSummary.nadiCancelled) ||
      (k.key === "bhakoot" && baseMatch.doshaSummary.bhakootDosha && baseMatch.doshaSummary.bhakootCancelled);
    const level: MilanLevel = cancelled ? "middle" : ratio >= 0.75 ? "good" : ratio > 0.25 ? "middle" : "low";
    return {
      key: k.key,
      title: b(k.labelEn, k.labelHi),
      score: k.score,
      max: k.max,
      level,
      text: join(text.about, cancelled ? CANCELLED[k.key as "nadi" | "bhakoot"] : text[level]),
    };
  });

  const names = (level: MilanLevel) => kootas.filter((k) => k.level === level);
  const listOf = (items: MilanKootaReading[]) => b(items.map((k) => k.title.en).join(", "), items.map((k) => k.title.hi).join(", "));
  const strong = listOf(names("good"));
  const weak = listOf(names("low"));

  const summary: MilanPhaladesh["summary"] = [
    {
      title: b("The match as a whole", "सम्पूर्ण मिलान"),
      text: join(
        b(`Together you score ${baseMatch.totalScore} of 36 Gunas, and ${porutham.score} of 10 Poruthams.`, `आपके 36 में से ${baseMatch.totalScore} गुण और 10 में से ${porutham.score} पोरुथम मिलते हैं।`),
        overall(baseMatch.totalScore),
      ),
    },
    {
      title: b("Your strengths as a couple", "जोड़ी की शक्तियां"),
      text: strong.en
        ? b(`You are best supported in ${strong.en}. Lean on these when other matters feel difficult.`, `आपको सबसे अधिक सहारा ${strong.hi} से मिलता है। कठिन समय में इन्हीं पर भरोसा रखें।`)
        : b("No single koota stands out, so the strength of this marriage will come from the effort you both put in.", "कोई एक कूट विशेष रूप से प्रबल नहीं है, इसलिए इस विवाह की शक्ति आप दोनों के प्रयास से आएगी।"),
    },
    {
      title: b("What to discuss before the wedding", "विवाह से पहले किन बातों पर चर्चा करें"),
      text: weak.en
        ? b(`Give time to ${weak.en}. Talk openly about money, family expectations, work and where you will live.`, `${weak.hi} पर समय दें। धन, पारिवारिक अपेक्षाओं, काम और निवास पर खुलकर बात करें।`)
        : b("No koota is weak. Still, talk openly about money, family expectations, work and where you will live.", "कोई कूट कमजोर नहीं है। फिर भी धन, पारिवारिक अपेक्षाओं, काम और निवास पर खुलकर बात करें।"),
    },
  ];

  // Dasha periods need a real birth date; with only a star or a name there is nothing to read.
  if (groom.mode === "birth" && bride.mode === "birth") {
    const running = (person: typeof groom): Bilingual => {
      const md = person.vimshottari.periods.find((p) => p.isCurrent);
      if (!md) return b("", "");
      const lord = PLANET_NAMES[md.lord as PlanetKey] ?? b(md.lord, md.lord);
      return b(`${person.name} is in the ${lord.en} period until ${md.endDate}.`, `${person.name} की ${lord.hi} महादशा ${md.endDate} तक है।`);
    };
    const first = running(groom);
    const second = running(bride);
    if (first.en && second.en) {
      summary.push({
        title: b("Timing for you both", "दोनों का वर्तमान समय"),
        text: join(first, second, b("Choose the wedding date from the Muhurat page and have your Pandit Ji fix the exact Lagna.", "विवाह की तिथि मुहूर्त पृष्ठ से चुनें और सटीक लग्न पंडित जी से निश्चित कराएं।")),
      });
    }
  }
  summary.push({
    title: b("A word for both families", "दोनों परिवारों के लिए"),
    text: b(
      "Guna Milan is one guide among many. Character, respect, health, education and the free consent of both partners matter just as much.",
      "गुण मिलान अनेक मार्गदर्शकों में से एक है। चरित्र, सम्मान, स्वास्थ्य, शिक्षा और दोनों की स्वतंत्र सहमति उतनी ही महत्वपूर्ण हैं।",
    ),
  });

  return { kootas, summary };
}
