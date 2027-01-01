/**
 * The name one member sees for another: first letter of the first name, then the whole surname ("A. Tiwari").
 * Members see their own full name and staff see full names; everything member-facing about somebody else goes through here.
 */

/** A leading letter with its marks, keeping a Devanagari conjunct together ("प्रि", not a stranded "प्"). */
const FIRST_LETTER = /\p{L}(?:\p{M}|[\u200C\u200D]|(?<=\u094D[\u200C\u200D]?)\p{L})*/u;
const HONORIFIC = /^(?:(?:dr|mr|mrs|ms|miss|er|ca|adv|prof)\.?\s+|(?:shri|sri|smt|kumari|ku|km|श्री|श्रीमती|सुश्री|कु|डॉ)\.?\s+)+/iu;

function tidy(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function publicNameParts(firstName: string | null | undefined, lastName: string | null | undefined) {
  let first = tidy(firstName);
  let surname = tidy(lastName);
  first = first.replace(HONORIFIC, "") || first;
  // A whole name typed into the first-name box must not be shown in full: its last word is the surname.
  if (!surname) {
    const words = first.split(" ");
    if (words.length > 1) {
      surname = words[words.length - 1]!;
      first = words[0]!;
    }
  }
  if (surname && surname === surname.toLowerCase()) {
    surname = surname.replace(/(^|[\s-])(\p{Ll})/gu, (_, gap: string, letter: string) => gap + letter.toUpperCase());
  }
  const initial = FIRST_LETTER.exec(first)?.[0] ?? "";
  return { initial: initial.toUpperCase(), surname };
}

export function publicName(firstName: string | null | undefined, lastName: string | null | undefined, fallback = "Member"): string {
  const { initial, surname } = publicNameParts(firstName, lastName);
  return [initial ? `${initial}.` : "", surname].filter(Boolean).join(" ") || fallback;
}
