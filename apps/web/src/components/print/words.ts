/** Words shared by the printed reports. */

export const SIGN_SHORT = {
  en: ["Ari", "Tau", "Gem", "Can", "Leo", "Vir", "Lib", "Sco", "Sag", "Cap", "Aqu", "Pis"],
  hi: ["मेष", "वृष", "मिथु", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चि", "धनु", "मकर", "कुंभ", "मीन"],
};

export const HINDI: Record<string, string> = {
  Deva: "देव", Manushya: "मनुष्य", Rakshasa: "राक्षस", Adi: "आदि", Madhya: "मध्य", Antya: "अन्त्य",
  Horse: "अश्व", Elephant: "गज", Sheep: "मेष", Serpent: "सर्प", Dog: "श्वान", Cat: "मार्जार", Rat: "मूषक",
  Cow: "गौ", Buffalo: "महिष", Tiger: "व्याघ्र", Deer: "मृग", Monkey: "वानर", Mongoose: "नकुल", Lion: "सिंह",
  Mangala: "मंगला", Pingala: "पिंगला", Dhanya: "धान्या", Bhramari: "भ्रामरी", Bhadrika: "भद्रिका",
  Ulka: "उल्का", Siddha: "सिद्धा", Sankata: "संकटा",
  "Adhi Mitra": "अधिमित्र", Mitra: "मित्र", Sama: "सम", Shatru: "शत्रु", "Adhi Shatru": "अधिशत्रु",
  Sun: "सूर्य", Moon: "चंद्र", Mars: "मंगल", Mercury: "बुध", Jupiter: "गुरु", Venus: "शुक्र", Saturn: "शनि", Rahu: "राहु", Ketu: "केतु",
};

/** 2026-12-26 → 26-12-2026 */
export const date = (iso: string) => iso.split("-").reverse().join("-");
