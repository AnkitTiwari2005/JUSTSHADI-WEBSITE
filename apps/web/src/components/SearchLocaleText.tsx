"use client";

import React from "react";
import { useLanguage } from "@/components/LanguageContext";
import { SITE_DICTIONARY, type SiteDictionary } from "@/lib/i18n";

type SearchTextKey = keyof SiteDictionary["search"];

export function SearchLocaleText({
  k,
  fallback,
}: {
  k: SearchTextKey;
  fallback?: string;
}) {
  const { lang } = useLanguage();
  return <>{SITE_DICTIONARY[lang].search[k] ?? fallback ?? ""}</>;
}

export function SearchGenderSelect({ defaultValue }: { defaultValue: string }) {
  const { lang } = useLanguage();
  const ts = SITE_DICTIONARY[lang].search;
  return (
    <select aria-label="Looking for" id="f-gender" name="g" defaultValue={defaultValue} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs">
      <option value="all">{ts.allProfiles}</option>
      <option value="bride">{ts.bridesOnly}</option>
      <option value="groom">{ts.groomsOnly}</option>
    </select>
  );
}

export function SearchReligionSelect({ defaultValue }: { defaultValue: string }) {
  const { lang } = useLanguage();
  const ts = SITE_DICTIONARY[lang].search;
  return (
    <select aria-label="Religion" id="f-religion" name="religion" defaultValue={defaultValue} className="w-full min-h-[38px] rounded-xl border border-maroon/20 bg-white px-2.5 py-1.5 text-xs">
      <option value="">{ts.anyFaith}</option>
      <option value="hindu">Hindu</option>
      <option value="jain">Jain</option>
      <option value="sikh">Sikh</option>
      <option value="buddhist">Buddhist</option>
      <option value="parsi">Parsi</option>
    </select>
  );
}

export function SearchMatchHeading({ count }: { count: number }) {
  const { lang } = useLanguage();
  const ts = SITE_DICTIONARY[lang].search;
  const suffix = count === 1 ? ts.matchFoundSuffix : ts.matchesFoundSuffix;
  return (
    <>
      {count} {suffix}
    </>
  );
}
