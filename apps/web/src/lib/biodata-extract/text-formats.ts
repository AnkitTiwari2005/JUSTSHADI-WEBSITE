/**
 * Identifies actual file type from leading magic bytes so misnamed WhatsApp/email biodatas
 * (e.g. a PDF saved as `.doc`, an RTF saved as `.doc`, or an image without extension) still parse cleanly.
 */
export function detectMagicFormat(bytes: Uint8Array): "pdf" | "zip" | "ole2" | "rtf" | "image" | null {
  if (bytes.byteLength < 8) return null;
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return "pdf"; // %PDF-
  }
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05)) {
    return "zip"; // PK.. (.docx / .odt)
  }
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    return "ole2"; // Legacy Word .doc CFB
  }
  if (bytes[0] === 0x7b && bytes[1] === 0x5c && bytes[2] === 0x72 && bytes[3] === 0x74 && bytes[4] === 0x66) {
    return "rtf"; // {\rtf
  }
  if (
    (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) ||
    (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) ||
    (bytes.byteLength >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50)
  ) {
    return "image";
  }
  return null;
}

/** Decodes common XML/HTML named and numeric entities into UTF-8 text. */
export function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

/**
 * Extracts structured text from RTF documents while skipping header/theme/image groups
 * (`\fonttbl`, `\colortbl`, `\stylesheet`, `\pict`, `\object`, `\*`) and decoding `\par`, `\tab`, `\'hh`, and `\uN`.
 */
export function extractTextFromRtf(rtfText: string): string {
  const SKIP_DESTINATIONS = new Set([
    "fonttbl",
    "colortbl",
    "stylesheet",
    "info",
    "pict",
    "object",
    "header",
    "footer",
    "headerl",
    "headerr",
    "headerf",
    "footerl",
    "footerr",
    "footerf",
    "fldinst",
    "themedata",
    "colorschememapping",
    "latentstyles",
    "datastore",
    "xmlnstbl",
    "mmathPr",
  ]);

  const stack: Array<{ uc: number; skip: boolean }> = [];
  let uc = 1;
  let skip = false;
  let skipCharCount = 0;
  let hexBuf: number[] = [];
  const out: string[] = [];

  const flushHex = () => {
    if (hexBuf.length === 0) return;
    try {
      const decoder = new TextDecoder("windows-1252");
      out.push(decoder.decode(new Uint8Array(hexBuf)));
    } catch {
      out.push(String.fromCharCode(...hexBuf));
    }
    hexBuf = [];
  };

  let i = 0;
  const len = rtfText.length;
  while (i < len) {
    const ch = rtfText[i]!;
    if (ch === "{") {
      flushHex();
      stack.push({ uc, skip });
      i++;
      continue;
    }
    if (ch === "}") {
      flushHex();
      const prev = stack.pop();
      if (prev) {
        uc = prev.uc;
        skip = prev.skip;
      }
      i++;
      continue;
    }
    if (ch === "\\") {
      const next = rtfText[i + 1] ?? "";
      if (next === "'" && i + 3 < len) {
        const byte = Number.parseInt(rtfText.slice(i + 2, i + 4), 16);
        if (!skip && Number.isFinite(byte)) {
          if (skipCharCount > 0) skipCharCount--;
          else hexBuf.push(byte);
        }
        i += 4;
        continue;
      }
      flushHex();
      if (next === "\\" || next === "{" || next === "}") {
        if (!skip) {
          if (skipCharCount > 0) skipCharCount--;
          else out.push(next);
        }
        i += 2;
        continue;
      }
      if (next === "*") {
        skip = true;
        i += 2;
        continue;
      }
      if (next === "~") {
        if (!skip) out.push(" ");
        i += 2;
        continue;
      }
      if (next === "_" || next === "-") {
        if (!skip) out.push("-");
        i += 2;
        continue;
      }
      if (next === "\r" || next === "\n") {
        if (!skip) out.push("\n");
        i += 2;
        continue;
      }

      const ctrlMatch = rtfText.slice(i + 1).match(/^([a-zA-Z]+)(-?\d+)? ?/);
      if (ctrlMatch) {
        const word = ctrlMatch[1]!;
        const param = ctrlMatch[2] ? Number.parseInt(ctrlMatch[2], 10) : null;
        if (SKIP_DESTINATIONS.has(word)) skip = true;
        else if (word === "uc" && param !== null) uc = param;
        else if (!skip) {
          if (word === "par" || word === "line") out.push("\n");
          else if (word === "tab") out.push("\t");
          else if (word === "row") out.push("\n");
          else if (word === "cell") out.push("\t");
          else if (word === "emdash") out.push("—");
          else if (word === "endash") out.push("–");
          else if (word === "u" && param !== null) {
            const cp = param < 0 ? 65536 + param : param;
            out.push(String.fromCharCode(cp));
            skipCharCount = uc;
          }
        }
        i += 1 + ctrlMatch[0].length;
        continue;
      }
      i += 2;
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      i++;
      continue;
    }
    flushHex();
    if (!skip) {
      if (skipCharCount > 0) skipCharCount--;
      else out.push(ch);
    }
    i++;
  }
  flushHex();
  return out.join("").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Extracts structured row-and-column text from WordprocessingML XML (`word/document.xml`, headers, footers).
 * Deduplicates `<mc:Fallback>` duplicate shapes when `<mc:Choice>` is present and joins `<w:tbl>` cells with tabs.
 */
export function extractTextFromDocXml(xmlText: string): string {
  // Remove Word alternate fallback duplicate nodes so modern drawing textboxes aren't duplicated twice
  const cleaned = xmlText
    .replace(/<mc:Fallback[\s\S]*?<\/mc:Fallback>/gi, "")
    .replace(/<w:fldInstrText[\s\S]*?<\/w:fldInstrText>/gi, "")
    .replace(/<w:instrText[\s\S]*?<\/w:instrText>/gi, "");

  // Fast recursive/token scanner walking paragraphs & table cells
  const tokens = cleaned.match(/<[^>]+>|[^<]+/g) ?? [];
  const out: string[] = [];
  let insideText = false;
  let inTableCell = false;
  let cellHasText = false;
  let inParagraph = false;

  for (const tok of tokens) {
    if (!tok.startsWith("<")) {
      if (insideText) {
        out.push(decodeXmlEntities(tok));
        if (inTableCell) cellHasText = true;
      }
      continue;
    }

    if (/^<w:t(?:\s|>)/i.test(tok)) {
      insideText = !tok.endsWith("/>");
    } else if (/^<\/w:t>/i.test(tok)) {
      insideText = false;
    } else if (/^<w:tab(?:\s|\/|>)/i.test(tok)) {
      out.push("\t");
    } else if (/^<w:(?:br|cr)(?:\s|\/|>)/i.test(tok)) {
      out.push("\n");
    } else if (/^<w:noBreakHyphen(?:\s|\/|>)/i.test(tok)) {
      out.push("-");
    } else if (/^<w:tc(?:\s|>)/i.test(tok)) {
      inTableCell = true;
      cellHasText = false;
    } else if (/^<\/w:tc>/i.test(tok)) {
      if (cellHasText) out.push("\t");
      inTableCell = false;
      cellHasText = false;
    } else if (/^<\/w:tr>/i.test(tok)) {
      out.push("\n");
    } else if (/^<w:p(?:\s|>)/i.test(tok)) {
      inParagraph = true;
    } else if (/^<\/w:p>/i.test(tok)) {
      if (inParagraph && !inTableCell) out.push("\n");
      else if (inTableCell && cellHasText) out.push(" ");
      inParagraph = false;
    }
  }

  return out
    .join("")
    .split("\n")
    .map((line) => line.replace(/[ \t]+\n/g, "\n").replace(/\t+/g, "\t").replace(/\t$/, "").trimEnd())
    .filter((line) => line.trim().length > 0)
    .join("\n");
}

/**
 * Extracts structured row-and-column text from OpenDocument Text XML (`content.xml` inside `.odt`).
 */
export function extractTextFromOdtXml(xmlText: string): string {
  const tokens = xmlText.match(/<[^>]+>|[^<]+/g) ?? [];
  const out: string[] = [];
  let textDepth = 0;

  for (const tok of tokens) {
    if (!tok.startsWith("<")) {
      if (textDepth > 0) out.push(decodeXmlEntities(tok));
      continue;
    }
    if (/^<text:(?:p|h|span|a)(?:\s|>)/i.test(tok)) {
      if (!tok.endsWith("/>")) textDepth++;
    } else if (/^<\/text:(?:p|h|span|a)>/i.test(tok)) {
      textDepth = Math.max(0, textDepth - 1);
      if (/^<\/text:(?:p|h)>/i.test(tok)) out.push("\n");
    } else if (/^<text:tab(?:\s|\/|>)/i.test(tok)) {
      out.push("\t");
    } else if (/^<text:s(?:\s|\/|>)/i.test(tok)) {
      out.push(" ");
    } else if (/^<text:line-break(?:\s|\/|>)/i.test(tok)) {
      out.push("\n");
    } else if (/^<\/table:table-cell>/i.test(tok)) {
      out.push("\t");
    } else if (/^<\/table:table-row>/i.test(tok)) {
      out.push("\n");
    }
  }

  return out
    .join("")
    .split("\n")
    .map((l) => l.replace(/\t$/, "").trimEnd())
    .filter((l) => l.trim().length > 0)
    .join("\n");
}

/**
 * Extracts visible structured text from HTML biodata documents (preserving table cell boundaries as tabs).
 */
export function extractTextFromHtml(htmlText: string): string {
  if (typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(htmlText, "text/html");
      doc.querySelectorAll("script,style,noscript,svg").forEach((el) => el.remove());

      const walk = (node: Node): string => {
        if (node.nodeType === 3) return (node.textContent ?? "").replace(/\s+/g, " ");
        if (node.nodeType !== 1) return "";
        const el = node as HTMLElement;
        const tag = el.tagName.toLowerCase();
        if (tag === "br") return "\n";
        const childrenText = Array.from(el.childNodes).map(walk).join("");
        if (tag === "td" || tag === "th") return `${childrenText.trim()}\t`;
        if (tag === "tr" || tag === "p" || tag === "div" || tag === "li" || /^h[1-6]$/.test(tag)) {
          return `${childrenText.replace(/\t$/, "").trim()}\n`;
        }
        return childrenText;
      };

      const body = doc.body ?? doc.documentElement;
      const walked = body ? walk(body) : "";
      if (walked.trim()) {
        return walked
          .split("\n")
          .map((l) => l.trimEnd())
          .filter((l) => l.trim().length > 0)
          .join("\n");
      }
    } catch {
      // Fallback below
    }
  }

  const stripped = htmlText
    .replace(/<(script|style|noscript)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/(td|th)>/gi, "\t")
    .replace(/<\/(tr|p|div|li|h[1-6])>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  return decodeXmlEntities(stripped)
    .split("\n")
    .map((l) => l.replace(/\t$/, "").trimEnd())
    .filter((l) => l.trim().length > 0)
    .join("\n");
}
