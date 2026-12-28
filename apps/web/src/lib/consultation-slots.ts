import { z } from "zod";
import "@justshadi/shared/schemas"; // zod settings (messages, no eval) must load before any schema is built
import { isValidIndianMobile, normalizeIndianMobile as sharedNormalizeIndianMobile } from "@justshadi/shared/utils";

export type ConsultationChannel = "voice" | "whatsapp_video";

export interface ConsultationTopicOption {
  id: string;
  en: string;
  hi: string;
  durationMin: number;
}

export const CONSULTATION_TOPICS: ConsultationTopicOption[] = [
  {
    id: "kundli-milan",
    en: "36-Guna Kundli & Ashtakoot",
    hi: "36-गुण कुंडली मिलान",
    durationMin: 15,
  },
  {
    id: "manglik-dosha",
    en: "Manglik / Nadi / Bhakoot Check",
    hi: "मांगलिक / नाड़ी दोष विचार",
    durationMin: 15,
  },
  {
    id: "vivah-muhurat",
    en: "Roka & Vivah Muhurat",
    hi: "रोका एवं विवाह मुहूर्त",
    durationMin: 15,
  },
  {
    id: "family-match",
    en: "Matchmaker Family Shortlist",
    hi: "मैचमेकर पारिवारिक चयन",
    durationMin: 15,
  },
  {
    id: "vastu-numerology",
    en: "Vastu & Name Numerology",
    hi: "वास्तु एवं अंक ज्योतिष",
    durationMin: 15,
  },
];

export const CONSULTATION_CHANNELS: ReadonlyArray<{
  id: ConsultationChannel;
  en: string;
  hi: string;
  subEn: string;
  subHi: string;
}> = [
  {
    id: "voice",
    en: "15-Min Phone Call",
    hi: "15-मिनट फ़ोन कॉल",
    subEn: "Direct call from Rohini desk",
    subHi: "रोहिणी कार्यालय से सीधा कॉल",
  },
  {
    id: "whatsapp_video",
    en: "WhatsApp Video Call",
    hi: "व्हाट्सएप वीडियो कॉल",
    subEn: "With parents & family live",
    subHi: "माता-पिता के साथ वीडियो परामर्श",
  },
];

export interface IstSlotDefinition {
  id: string;
  label: string;
  period: "morning" | "afternoon" | "evening";
  istMinutes: number;
}

export const DAILY_IST_SLOTS: IstSlotDefinition[] = [
  { id: "1030", label: "10:30 AM", period: "morning", istMinutes: 10 * 60 + 30 },
  { id: "1100", label: "11:00 AM", period: "morning", istMinutes: 11 * 60 },
  { id: "1130", label: "11:30 AM", period: "morning", istMinutes: 11 * 60 + 30 },
  { id: "1200", label: "12:00 PM", period: "morning", istMinutes: 12 * 60 },
  { id: "1230", label: "12:30 PM", period: "morning", istMinutes: 12 * 60 + 30 },
  { id: "1530", label: "03:30 PM", period: "afternoon", istMinutes: 15 * 60 + 30 },
  { id: "1600", label: "04:00 PM", period: "afternoon", istMinutes: 16 * 60 },
  { id: "1630", label: "04:30 PM", period: "afternoon", istMinutes: 16 * 60 + 30 },
  { id: "1700", label: "05:00 PM", period: "afternoon", istMinutes: 17 * 60 },
  { id: "1830", label: "06:30 PM", period: "evening", istMinutes: 18 * 60 + 30 },
  { id: "1900", label: "07:00 PM", period: "evening", istMinutes: 19 * 60 },
  { id: "1930", label: "07:30 PM", period: "evening", istMinutes: 19 * 60 + 30 },
];

export interface IstDateParts {
  dateIso: string; // YYYY-MM-DD in Asia/Kolkata
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  minutesOfDay: number;
  weekdayIndex: number; // 0 = Sun ... 6 = Sat
}

const WEEKDAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAYS_HI = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"] as const;
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const MONTHS_HI = [
  "जन",
  "फ़र",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुल",
  "अग",
  "सित",
  "अक्तू",
  "नव",
  "दिस",
] as const;

export function getIstDateParts(now: Date = new Date()): IstDateParts {
  const istMs = now.getTime() + 330 * 60 * 1000; // UTC +5:30 fixed offset (India has no DST)
  const ist = new Date(istMs);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1;
  const day = ist.getUTCDate();
  const hour = ist.getUTCHours();
  const minute = ist.getUTCMinutes();
  const weekdayIndex = ist.getUTCDay();
  const dateIso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return {
    dateIso,
    year,
    month,
    day,
    hour,
    minute,
    minutesOfDay: hour * 60 + minute,
    weekdayIndex,
  };
}

export interface IstScheduleSlot extends IstSlotDefinition {
  available: boolean;
}

export interface IstScheduleDay {
  dateIso: string;
  isToday: boolean;
  isTomorrow: boolean;
  weekdayEn: string;
  weekdayHi: string;
  dateShortEn: string;
  dateShortHi: string;
  slots: IstScheduleSlot[];
  availableCount: number;
}

/**
 * Generates upcoming booking days strictly aligned to Asia/Kolkata (IST).
 * Today's slots require at least 30 minutes of preparation buffer.
 */
export function buildIstScheduleDays(numDays = 7, now: Date = new Date()): IstScheduleDay[] {
  const todayIst = getIstDateParts(now);
  const days: IstScheduleDay[] = [];

  // Midnight UTC representing today's IST date
  const baseMidnightUtcMs = Date.UTC(todayIst.year, todayIst.month - 1, todayIst.day);

  for (let offset = 0; offset < numDays; offset++) {
    const target = new Date(baseMidnightUtcMs + offset * 24 * 60 * 60 * 1000);
    const y = target.getUTCFullYear();
    const m = target.getUTCMonth() + 1;
    const d = target.getUTCDate();
    const wd = target.getUTCDay();
    const dateIso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const isToday = offset === 0;
    const isTomorrow = offset === 1;

    const slots: IstScheduleSlot[] = DAILY_IST_SLOTS.map((slot) => ({
      ...slot,
      available: !isToday || slot.istMinutes >= todayIst.minutesOfDay + 30,
    }));

    days.push({
      dateIso,
      isToday,
      isTomorrow,
      weekdayEn: WEEKDAYS_EN[wd]!,
      weekdayHi: WEEKDAYS_HI[wd]!,
      dateShortEn: `${d} ${MONTHS_EN[m - 1]!}`,
      dateShortHi: `${d} ${MONTHS_HI[m - 1]!}`,
      slots,
      availableCount: slots.filter((s) => s.available).length,
    });
  }

  return days;
}

/** Single shared implementation (see packages/shared). Re-exported to keep existing imports working. */
export const normalizeIndianMobile = sharedNormalizeIndianMobile;

export function isValidIstBookingDate(dateIso: string, now: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return false;
  const days = buildIstScheduleDays(14, now);
  return days.some((d) => d.dateIso === dateIso);
}

export const ConsultationBookSchema = z.object({
  name: z.string().trim().min(2, "Please enter family / caller name.").max(80),
  mobile: z
    .string()
    .max(32)
    .transform((v) => sharedNormalizeIndianMobile(v))
    .refine((v) => isValidIndianMobile(v), "Enter a valid 10-digit Indian mobile number."),
  email: z.string().trim().max(160).email("Enter a valid email address.").optional().or(z.literal("")),
  city: z.string().trim().max(70).optional(),
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid IST booking date."),
  // Must be one of the published slot labels — free text used to be accepted, which defeated capacity checks.
  slotTime: z
    .string()
    .trim()
    .refine((v) => DAILY_IST_SLOTS.some((s) => s.label === v), "Select an available IST slot time."),
  consent: z.literal(true, { error: () => "Please accept the consent to be contacted." }),
  channel: z.enum(["voice", "whatsapp_video"]).default("voice"),
  topic: z
    .string()
    .trim()
    .refine((v) => CONSULTATION_TOPICS.some((t) => t.en === v), "Select a valid consultation topic."),
  attachedKundliSummary: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
  wantsPriorityToken: z.boolean().optional().default(false),
  /** GST state code, only used when the priority token is actually charged. */
  billingState: z.string().max(2).optional(),
  source: z.enum(["pandit_ji", "kundli_matching"]).optional().default("pandit_ji"),
});
