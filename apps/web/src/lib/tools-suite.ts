export type ToolKey = "kundli" | "janam" | "manglik" | "biodata" | "budget" | "dna";

export interface ToolSuiteEntry {
  href: string;
  shortTitle: string;
  title: string;
  badge: string;
  desc: string;
  highlights: readonly string[];
  category: "vedic" | "planning";
  toolKey: ToolKey;
}

export const TOOLS_SUITE_ITEMS: readonly ToolSuiteEntry[] = [
  {
    href: "/free-kundli",
    shortTitle: "Free Janam Kundli",
    title: "Free Janam Kundli & Vedic Patrika",
    badge: "D1 · D9 · D10 · 337 Bindus",
    desc: "Instant birth chart with Lagna, Navamsa (D9), Dasamsa (D10), Moon & Chalit North/South charts, Vimshottari/Yogini/Chara Dashas, Sade Sati, and Ashtakavarga.",
    highlights: ["Lahiri & B.V. Raman Ayanamsa", "North & South Indian Charts", "Bilingual EN + हिन्दी"],
    category: "vedic",
    toolKey: "janam",
  },
  {
    href: "/kundli-matching",
    shortTitle: "36-Guna Match",
    title: "36-Guna Ashtakoot & 10-Porutham Milan",
    badge: "8-Koota + Vivah Timing",
    desc: "Full bride & groom compatibility matching across Ashtakoot Gunas, 10 South-Indian Porutham, Nadi/Bhakoot exceptions, and 24-month Vivah Muhurat windows.",
    highlights: ["Birth Details, Nakshatra & Name Modes", "Manglik & Dosha Parihara Rules", "Multi-Page Print PDF"],
    category: "vedic",
    toolKey: "kundli",
  },
  {
    href: "/manglik-dosha",
    shortTitle: "Manglik Checker",
    title: "Manglik Dosha & Parashari Cancellation",
    badge: "Lagna · Moon · Venus",
    desc: "Inspects Mars placement in houses 1, 2, 4, 7, 8, and 12 from Ascendant, Moon, and Venus with classical cancellation logic and clear non-fearful guidance.",
    highlights: ["28+ Age & Guru Aspect Rules", "Clear Cancellation Breakdown", "No Scare-Mongering Gates"],
    category: "vedic",
    toolKey: "manglik",
  },
  {
    href: "/biodata-maker",
    shortTitle: "Biodata Maker",
    title: "22-Field Marriage Biodata Studio",
    badge: "Auto-Saved Draft PDF",
    desc: "Create a dignified Indian family biodata with 22 structured personal, horoscope, family, and contact fields, royal letterhead themes, photo crop & WhatsApp text.",
    highlights: ["3 Heirloom Stationery Themes", "Client Photo Compression", "Browser Draft Auto-Save"],
    category: "planning",
    toolKey: "biodata",
  },
  {
    href: "/wedding-budget",
    shortTitle: "Wedding Budget",
    title: "10-Category Wedding Budget & Family Split",
    badge: "Bride vs Groom Split",
    desc: "Plan celebration spending across venue, catering, decor, photography, jewellery, outfits, and rituals with live per-guest figures and Bride/Groom cost split sliders.",
    highlights: ["10 Adjustable Ceremony Buckets", "Live ₹ & % Split Sliders", "Printable Family Sheet"],
    category: "planning",
    toolKey: "budget",
  },
  {
    href: "/compatibility-quiz",
    shortTitle: "Match DNA Quiz",
    title: "6-Question Match DNA Compatibility Quiz",
    badge: "6-Matrix Calibration",
    desc: "Answer 6 grounded relationship, family values, financial transparency, and city relocation prompts to discover your archetype and tune match rankings.",
    highlights: ["Saves Locally Without Signup", "Syncs When Signed In", "2-Minute Family Reflection"],
    category: "planning",
    toolKey: "dna",
  },
] as const;
