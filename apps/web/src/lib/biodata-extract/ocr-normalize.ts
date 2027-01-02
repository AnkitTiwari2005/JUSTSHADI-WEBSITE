const SCANNER_FOOTER_LINE_RE =
  /^\s*(?:scanned\s+(?:with|by)\s+(?:camscanner|adobe\s*scan|microsoft\s*lens|tapscanner|kaagaz|vflat|doc\s*scanner)|created\s+(?:with|by)\s+canva|this\s+(?:hindu|jain|sikh|muslim|christian)?\s*marriage\s+biodata\s+is\s+created\s+using.*|.*englishbiodata\.com.*|powered\s+by\s+\w+|page\s+\d+\s*(?:of|\/)\s*\d+)\s*$/i;

const ORNAMENT_GLYPH_RE = /[©®™¢§¦«»¤¶†‡•◦▪▫◆◇✦✧❖►▸➤➔→←↑↓■□●○★☆✓✔✘✕✗]+/g;

const OCR_LABEL_FIXES: Array<[RegExp, string]> = [
  [/\b(?:Narne|Narme|Narne|Narna|Nanie)\b(?=\s*[:;|lI=-])/gi, "Name"],
  [/\b(?:Fu11|Ful1|Fuli)\s+Name\b/gi, "Full Name"],
  [/\bD\.\s*DOB\b/g, "DOB"],
  [/\b(?:D\.?\s*[0O]\.?\s*B\.?|[0O]\.?\s*O\.?\s*B\.?)\b/gi, "DOB"],
  // A capital I read as a small L: "lyer" → "Iyer", "lndore" → "Indore". No name or word starts that way.
  [/(?<![A-Za-z])l(?=[bcdfghjkmnqrstvwxyz][a-z]{2})/g, "I"],
  // "5ft Sin" or "5'lO\"" height digits misread as letters
  [/(\d\s*(?:ft\.?|feet|['’])\s*)S(?=\s*(?:in\b|inch|["”]))/gi, "$15"],
  [/(\b[4-6]\s*(?:ft\.?|feet|['’])\s*)[lI](\d)/gi, "$11$2"],
  [/(\b[4-6]\s*(?:ft\.?|feet|['’])\s*1)[OoQD](?=\s*(?:in\b|inch|["”]|$|\s))/gi, "$10"],
  [/\b([4-6])\s*\.\s*([01]\d)\s*(?:ft|feet)\b/gi, "$1'$2\""],
  [/\bDate\s+[0o]f\s+B[i1l]rth\b/gi, "Date of Birth"],
  [/\bB[i1l]rth\s+[0O]ate\b/gi, "Birth Date"],
  [/\bT[i1l]me\s+[0o]f\s+B[i1l]rth\b/gi, "Time of Birth"],
  [/\bB[i1l]rth\s+T[i1l]me\b/gi, "Birth Time"],
  [/\bP[l1]ace\s+[0o]f\s+B[i1l]rth\b/gi, "Place of Birth"],
  [/\bB[i1l]rth\s+P[l1]ace\b/gi, "Birth Place"],
  [/\b(?:He[1il]ght|Helght|Heght|He1qht)\b/gi, "Height"],
  [/\b(?:We[1il]ght|Welght)\b/gi, "Weight"],
  [/\b(?:G[0o]tra|G0tra|Gotr[ae]|Gothr[ae]|Gorta)\b/gi, "Gotra"],
  [/\b(?:C[o0]mplex[1il]on|Cornplexion)\b/gi, "Complexion"],
  [/\b(?:Re[1il]ig[1il]on|Religlon|Rel1gion)\b/gi, "Religion"],
  [/\b(?:C[o0]mmunity|Commun1ty)\b/gi, "Community"],
  [/\b(?:Educat[1il]on|Educatlon|Educat10n)\b/gi, "Education"],
  [/\b(?:Qual[1il]ficat[1il]on|Qualiflcation|Qualif1cat1on)\b/gi, "Qualification"],
  [/\b(?:[0O]ccupat[1il]on|Occupatlon|0ccupation)\b/gi, "Occupation"],
  [/\b(?:Pr[o0]fess[1il]on|Professlon)\b/gi, "Profession"],
  [/\bSa[1il]ary\b/gi, "Salary"],
  [/\b(?:Incorne|1ncome)\b/gi, "Income"],
  [/\b(?:M[0o]b[1il]le|Mob1le|MobiIe|Mob11e)\b/gi, "Mobile"],
  [/\b(?:C[o0]ntact|C0ntact)\b/gi, "Contact"],
  [/\b(?:Ph[o0]ne|Ph0ne)\b/gi, "Phone"],
  [/\b(?:F\s*ather|Fathcr|Fathe1)['’`]?s?\b/gi, "Father"],
  [/\b(?:M\s*other|M0ther|Mothcr|Mothe1)['’`]?s?\b/gi, "Mother"],
  [/\b(?:S[1il]bl[1il]ngs|Sib1ings)\b/gi, "Siblings"],
  [/\b(?:Br[o0]ther|Br0ther)\b/gi, "Brother"],
  [/\b(?:S[1il]ster|S1ster)\b/gi, "Sister"],
  [/\b(?:Mang[1il]ik|Mangl1k|Manga[1il]ik)\b/gi, "Manglik"],
  [/\b(?:Rash[1il])\b/gi, "Rashi"],
  [/\b(?:Nakshat[rt]a)\b/gi, "Nakshatra"],
  [/\b(?:Addr[ce]ss|Addrcss)\b/gi, "Address"],
  [/\b(?:Nat[1il]ve\s+P[l1]ace)\b/gi, "Native Place"],
  [/\b(?:Mar[1il]tal\s+Status)\b/gi, "Marital Status"],
  [/\b(?:E[\s-]?ma[1il]l|EmaiI)\b/gi, "Email"],
];

const KNOWN_LABEL_HEAD_RE =
  /^(\s*(?:full\s+name|candidate\s+name|name|dob|date\s+of\s+birth|birth\s+date|time\s+of\s+birth|birth\s+time|place\s+of\s+birth|birth\s+place|height|weight|gotra|maternal\s+gotra|mama\s+gotra|caste|sub\s*-?\s*caste|community|religion|sect|complexion|blood\s+group|marital\s+status|education|qualification|college|occupation|profession|company|employer|income|salary|package|annual\s+income|diet|manglik|rashi|nakshatra|father(?:'s)?\s*(?:name|occupation)?|mother(?:'s)?\s*(?:name|occupation)?|siblings?|brothers?|sisters?|family\s+type|native\s+place|address|city|contact(?:\s+no\.?)?|mobile(?:\s+no\.?)?|mob(?:\s+no\.?)?|phone(?:\s+no\.?)?|ph(?:\s+no\.?)?|whatsapp(?:\s+no\.?)?|email(?:\s+id)?|hobbies|about\s+me|expectations?))\s*[;|\]lI—–_]{1,2}\s+/i;

function repairDigitToken(raw: string): string {
  return raw
    .replace(/[OoQD]/g, "0")
    .replace(/[lI|!]/g, "1")
    .replace(/[Zz]/g, "2")
    .replace(/[Ss]/g, "5")
    .replace(/G/g, "6")
    .replace(/B/g, "8");
}

function repairDatesAndPhonesInLine(line: string): string {
  let out = line;

  // Repair OCR letter-for-digit errors inside date patterns like `12/O5/l995` or `12-0S-1996`
  out = out.replace(
    /\b([0-3OoIl|][0-9OoIl|])\s*([/\-.])\s*([01OoIl|][0-9OoIl|])\s*([/\-.])\s*([12Il][90Oo][0-9OoIl|S]{2})\b/g,
    (_, d: string, sep1: string, m: string, sep2: string, y: string) =>
      `${repairDigitToken(d)}${sep1}${repairDigitToken(m)}${sep2}${repairDigitToken(y)}`
  );

  // Repair OCR letter-for-digit errors inside Indian mobile values (10 digits starting 6-9, optionally +91)
  out = out.replace(
    /((?:mobile|phone|contact|mob|call|whatsapp|tel)[^:\n]{0,18}[:\s]+)([+0-9OoIl|SsB\s-]{10,18})/gi,
    (full, prefix: string, numPart: string) => {
      const compact = numPart.replace(/[\s-]/g, "");
      if (compact.length < 10 || compact.length > 13) return full;
      const hasDigit = /\d/.test(compact);
      if (!hasDigit) return full;
      const repaired = repairDigitToken(compact);
      if (/^(?:\+?91|0)?[6-9]\d{9}$/.test(repaired)) {
        return `${prefix}${repaired}`;
      }
      return full;
    }
  );

  // Repair time like `10:l5 AM` or `O8:45 a.m.`
  out = out.replace(
    /\b([0-2OoIl|][0-9OoIl|])\s*[:.;]\s*([0-5OoIl|S][0-9OoIl|S])\s*(a\.m\.|p\.m\.|am|pm)(?=$|[\s,;)·\-])/gi,
    (_, hh: string, mm: string, ap: string) => `${repairDigitToken(hh)}:${repairDigitToken(mm)} ${ap.replace(/\./g, "").toUpperCase()}`
  );

  return out;
}

/**
 * Cleans OCR-noisy text from scanned Indian marriage biodatas and WhatsApp card images
 * while preserving Devanagari script, column tabs, and real digital spelling.
 */
export function normalizeOcrText(raw: string): string {
  if (!raw) return "";
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const cleaned: string[] = [];

  for (const rawLine of lines) {
    let line = rawLine
      .replace(/：/g, ":")
      .replace(/\u00A0/g, " ")
      .replace(ORNAMENT_GLYPH_RE, " ")
      // A Devanagari vowel-killer sign is never typed twice; a camera read sometimes doubles it, even across an invisible joiner.
      .replace(/\u094D(?:[\u200B-\u200D]*\u094D)+/g, "\u094D")
      // Strip decorative ASCII divider lines like `---------` or `=========`
      .replace(/^\s*[-_=~*·.]{4,}\s*$/, "")
      // Strip stray leading & trailing table-border punctuation left by boxed cards
      .replace(/^\s*[|`~^*+=\\/_.,;:]+\s*/, "")
      .replace(/\s*[|`¦]+\s*$/, "")
      // Collapse extreme horizontal noise while keeping single tab gaps
      .replace(/[ \t]{2,}/g, (ws) => (ws.includes("\t") ? "\t" : ws.length >= 4 ? "\t" : " "))
      // A smudged colon or bullet before a value comes through as "+ "
      .replace(/([\t:])\s*\+\s+(?=[A-Za-z\u0900-\u097F])/g, (_, sep: string) => (sep === ":" ? ": " : "\t"))
      // The dot over this gotra's name is the first thing a poor photo loses
      .replace(/शाडिल्य/g, "शांडिल्य")
      .trim();

    if (!line || SCANNER_FOOTER_LINE_RE.test(line)) continue;
    // Skip lines made exclusively of 1-2 stray non-alphanumeric border artifacts
    if (line.length <= 2 && !/[A-Za-z0-9\u0900-\u097F]/.test(line)) continue;

    for (const [pattern, replacement] of OCR_LABEL_FIXES) {
      if (typeof replacement === "string") {
        line = line.replace(pattern, replacement);
      } else {
        line = line.replace(pattern, replacement);
      }
    }

    // Fix confused separator after known biodata labels (`Name | Rahul` -> `Name: Rahul`, `DOB ; 12/05/1995` -> `DOB: 12/05/1995`)
    line = line.replace(KNOWN_LABEL_HEAD_RE, "$1: ");

    // Normalize spaced colons (`Name   :   Value` -> `Name: Value`)
    line = line.replace(/^([A-Za-z][A-Za-z\s/&.'’-]{1,32}?)\s+:\s*/, "$1: ");

    // Normalize garbled currency glyphs from exported PDFs/OCR before Lakhs/LPA/Cr (e.g. `n20-25 Lakhs` -> `₹20-25 Lakhs`)
    if (/lakhs?|lpa|cr|crore/i.test(line)) {
      line = line.replace(/(:\s*|\t)[n£¥¢□■?]\s*(?=\d)/i, "$1₹");
    }

    line = repairDatesAndPhonesInLine(line);

    if (line.trim()) cleaned.push(line.trim());
  }

  return cleaned.join("\n").trim();
}
