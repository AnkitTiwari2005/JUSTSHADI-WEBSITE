"use client";

import React, { useEffect, useId, useMemo, useState } from "react";
import { MapPin, Clock, ChevronDown, Loader2, Search } from "lucide-react";
import { searchKundliCities, type KundliCity, convertGhatiPalToTime } from "@justshadi/kundli";
import { getCachedIndiaLocations, loadIndiaLocations, type LocationDirectoryIndex } from "@/lib/india-locations";

export interface KundliGeoValue {
  place: string;
  lat: number;
  lng: number;
  tzOffsetHours: number;
}

function formatCoordReadout(lat: number, lng: number, tzOffsetHours: number): string {
  const toDms = (deg: number, pos: string, neg: string) => {
    const abs = Math.abs(deg);
    const d = Math.floor(abs);
    const m = Math.round((abs - d) * 60);
    const dd = m === 60 ? d + 1 : d;
    const mm = m === 60 ? 0 : m;
    return `${dd}°${String(mm).padStart(2, "0")}'${deg >= 0 ? pos : neg}`;
  };
  const sign = tzOffsetHours >= 0 ? "+" : "-";
  const absTz = Math.abs(tzOffsetHours);
  const h = Math.floor(absTz);
  const mins = Math.round((absTz - h) * 60);
  const tzLabel = `UTC${sign}${h}:${String(mins).padStart(2, "0")}`;
  return `${toDms(lat, "N", "S")} · ${toDms(lng, "E", "W")} · ${tzLabel}`;
}

type LocationTone = "default" | "groom" | "bride";

const LOCATION_TONES: Record<LocationTone, {
  label: string;
  link: string;
  icon: string;
  searchBorder: string;
  browseBox: string;
  browseTitle: string;
  selectBorder: string;
  coordBox: string;
  coordTag: string;
  subBox: string;
  subInput: string;
  applyBtn: string;
}> = {
  default: {
    label: "text-maroon-mid/85",
    link: "text-maroon underline decoration-gold/60 underline-offset-2 hover:text-gold-dark",
    icon: "text-maroon-mid/85",
    searchBorder: "border-gold/40 focus:border-maroon",
    browseBox: "border-[#EE9D0C]/65 bg-white/85",
    browseTitle: "text-maroon-mid/85",
    selectBorder: "border-[#EE9D0C]/75 focus:border-maroon focus:ring-maroon/10",
    coordBox: "bg-ivory/80 border-gold/20 text-maroon-mid/85",
    coordTag: "text-gold-dark",
    subBox: "border-gold/20 bg-ivory/75",
    subInput: "border-gold/25 bg-cream",
    applyBtn: "bg-maroon text-gold-soft hover:bg-maroon-deep",
  },
  groom: {
    label: "text-[#EDF4FF]",
    link: "text-[#BAE6FD] underline decoration-[#7DD3FC]/75 underline-offset-2 hover:text-white",
    icon: "text-[#264685]/80",
    searchBorder: "border-[#6B93DB] focus:border-[#BAE6FD]",
    browseBox: "border-[#4D73BA] bg-[#1D376B]",
    browseTitle: "text-[#DCE8FF]",
    selectBorder: "border-[#6B93DB] focus:border-[#BAE6FD] focus:ring-[#BAE6FD]/25",
    coordBox: "bg-[#1D376B] border-[#4D73BA] text-[#E6F0FF]",
    coordTag: "text-[#BAE6FD]",
    subBox: "border-[#4D73BA] bg-[#1D376B]",
    subInput: "border-[#6B93DB] bg-white text-[#14274E]",
    applyBtn: "bg-[#EFF6FF] text-[#14274E] font-bold hover:bg-white",
  },
  bride: {
    label: "text-[#FFF0F5]",
    link: "text-[#FBCFE8] underline decoration-[#F9A8D4]/75 underline-offset-2 hover:text-white",
    icon: "text-[#7D2448]/80",
    searchBorder: "border-[#C97194] focus:border-[#FBCFE8]",
    browseBox: "border-[#A6486E] bg-[#661B3A]",
    browseTitle: "text-[#FCE1EC]",
    selectBorder: "border-[#C97194] focus:border-[#FBCFE8] focus:ring-[#FBCFE8]/25",
    coordBox: "bg-[#661B3A] border-[#A6486E] text-[#FFE8F0]",
    coordTag: "text-[#FBCFE8]",
    subBox: "border-[#A6486E] bg-[#661B3A]",
    subInput: "border-[#C97194] bg-white text-[#4A0E26]",
    applyBtn: "bg-[#FFF0F5] text-[#4A0E26] font-bold hover:bg-white",
  },
};

export function KundliLocationField({
  value,
  onChange,
  dobForGhati,
  onTimeConverted,
  lang = "en",
  label,
  showCoordSummary = false,
  enableBrowseMode = false,
  showBrowseToggle = false,
  compactBrowse = false,
  tone = "default",
}: {
  value: KundliGeoValue;
  onChange: (next: KundliGeoValue) => void;
  dobForGhati?: string;
  onTimeConverted?: (hhmm: string) => void;
  lang?: "en" | "hi";
  label?: string;
  showCoordSummary?: boolean;
  /** Enables the Country → State/Province → District/City dropdowns. */
  enableBrowseMode?: boolean;
  /** Shows a toggle pill beside Lat/Lng/TZ so Country/State/City dropdowns can open compactly anywhere. */
  showBrowseToggle?: boolean;
  /** Renders Country/State/City as a sleek horizontal 3-column row. */
  compactBrowse?: boolean;
  tone?: LocationTone;
}) {
  const tStyle = LOCATION_TONES[tone];
  const inputId = useId();
  const listId = useId();
  const countryId = useId();
  const stateId = useId();
  const cityId = useId();

  const [query, setQuery] = useState(value.place);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showGhati, setShowGhati] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(enableBrowseMode);

  const [selectedCountry, setSelectedCountry] = useState("India");
  const [selectedState, setSelectedState] = useState("Delhi");
  const [selectedCityId, setSelectedCityId] = useState("");

  const [ghati, setGhati] = useState(12);
  const [pal, setPal] = useState(30);
  const [vipal, setVipal] = useState(0);
  const [ghatiResult, setGhatiResult] = useState<string | null>(null);
  const [dirIdx, setDirIdx] = useState<LocationDirectoryIndex | null>(() => getCachedIndiaLocations());
  const [loadingPlaces, setLoadingPlaces] = useState(false);

  // Sync displayed input text when parent updates value.place asynchronously (member auto-fill / Studio quick-load).
  useEffect(() => {
    setQuery((prev) => (prev === value.place ? prev : value.place));
  }, [value.place]);

  const ensureLocations = () => {
    if (dirIdx || loadingPlaces) return;
    setLoadingPlaces(true);
    void loadIndiaLocations()
      .then((idx) => setDirIdx(idx))
      .finally(() => setLoadingPlaces(false));
  };

  useEffect(() => {
    if ((enableBrowseMode || browseOpen) && !dirIdx) {
      ensureLocations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enableBrowseMode, browseOpen]);

  const matches = useMemo(
    () => (dirIdx ? dirIdx.search(query, 15) : searchKundliCities(query, 12)),
    [dirIdx, query]
  );

  const countries = useMemo(() => (dirIdx ? dirIdx.getCountries() : ["India"]), [dirIdx]);
  const states = useMemo(
    () => (dirIdx ? dirIdx.getStates(selectedCountry) : ["Delhi"]),
    [dirIdx, selectedCountry]
  );
  const citiesInState = useMemo(
    () => (dirIdx ? dirIdx.getCities(selectedCountry, selectedState) : []),
    [dirIdx, selectedCountry, selectedState]
  );

  function pickCity(city: KundliCity) {
    const placeLabel = `${city.name}, ${city.state}${city.country !== "India" ? `, ${city.country}` : ""}`;
    setQuery(placeLabel);
    setSelectedCountry(city.country);
    setSelectedState(city.state);
    setSelectedCityId(city.id);
    setOpen(false);
    onChange({
      place: placeLabel,
      lat: city.lat,
      lng: city.lng,
      tzOffsetHours: city.tzOffsetHours,
    });
  }

  function handleCountryChange(nextCountry: string) {
    setSelectedCountry(nextCountry);
    const nextStates = dirIdx ? dirIdx.getStates(nextCountry) : [];
    const firstState = nextStates[0] ?? "";
    setSelectedState(firstState);
    setSelectedCityId("");
    const firstCity = firstState && dirIdx ? dirIdx.getCities(nextCountry, firstState)[0] : undefined;
    if (firstCity) pickCity(firstCity);
  }

  function handleStateChange(nextState: string) {
    setSelectedState(nextState);
    setSelectedCityId("");
    const firstCity = dirIdx ? dirIdx.getCities(selectedCountry, nextState)[0] : undefined;
    if (firstCity) pickCity(firstCity);
  }

  function handleCitySelect(nextCityId: string) {
    setSelectedCityId(nextCityId);
    const found = citiesInState.find((c) => c.id === nextCityId);
    if (found) pickCity(found);
  }

  function handleGhatiConvert() {
    if (!dobForGhati || !/^\d{4}-\d{2}-\d{2}$/.test(dobForGhati)) return;
    const res = convertGhatiPalToTime({
      dob: dobForGhati,
      ghati: Number(ghati) || 0,
      pal: Number(pal) || 0,
      vipal: Number(vipal) || 0,
      lat: value.lat,
      lng: value.lng,
      tzOffsetHours: value.tzOffsetHours,
    });
    setGhatiResult(
      lang === "hi"
        ? `सूर्योदय (${res.sunriseStr}) से ${res.time12}`
        : `Computed ${res.time12} (Sunrise ${res.sunriseStr})`
    );
    onTimeConverted?.(res.time24);
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className={`block text-[11px] font-bold uppercase tracking-wider ${tStyle.label}`}>
          {label ?? (lang === "hi" ? "जन्म स्थान (शहर / देश)" : "Birth City / Country")}
        </label>
        <div className="flex flex-wrap items-center gap-3">
          {!enableBrowseMode && showBrowseToggle && (
            <button
              type="button"
              onClick={() => {
                ensureLocations();
                setBrowseOpen((v) => !v);
              }}
              className={`text-[11px] font-semibold inline-flex items-center gap-1 ${tStyle.link}`}
            >
              <span>{lang === "hi" ? "देश / राज्य चुनें" : "Country / State"}</span>
              <ChevronDown className={`h-3 w-3 transition-transform ${browseOpen ? "rotate-180" : ""}`} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className={`text-[11px] font-semibold ${tStyle.link}`}
          >
            {lang === "hi" ? "अक्षांश / रेखांश" : "Lat/Lng/TZ"}
          </button>
          {onTimeConverted && (
            <button
              type="button"
              onClick={() => setShowGhati((v) => !v)}
              className={`text-[11px] font-semibold ${tStyle.link}`}
            >
              {lang === "hi" ? "घटी-पल से समय" : "Ghati·Pal"}
            </button>
          )}
        </div>
      </div>

      {/* Always-visible Search combobox */}
      <div className="relative">
        {enableBrowseMode ? (
          <Search className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${tStyle.icon}`} />
        ) : (
          <MapPin className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${tStyle.icon}`} />
        )}
        <input
          id={inputId}
          aria-label={label ?? (lang === "hi" ? "जन्म स्थान" : "Birth City / Country")}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && activeIndex >= 0 && matches[activeIndex] ? `${listId}-opt-${matches[activeIndex]!.id}` : undefined}
          value={query}
          onKeyDown={(e) => {
            if (!open || matches.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActiveIndex((i) => (i + 1) % matches.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActiveIndex((i) => (i <= 0 ? matches.length - 1 : i - 1));
            } else if (e.key === "Enter" && activeIndex >= 0 && matches[activeIndex]) {
              e.preventDefault();
              pickCity(matches[activeIndex]!);
            } else if (e.key === "Escape") {
              setOpen(false);
              setActiveIndex(-1);
            }
          }}
          onFocus={() => {
            setOpen(true);
            ensureLocations();
          }}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
            setOpen(true);
            ensureLocations();
            onChange({ ...value, place: e.target.value });
          }}
          placeholder={lang === "hi" ? "शहर, ज़िला या देश खोजें (Delhi, London, Dubai)..." : "Search city, district or country (Delhi, London, Dubai...)"}
          className={`w-full min-h-[42px] rounded-xl border bg-white pl-9 pr-8 py-2 text-sm text-maroon focus:outline-none ${tStyle.searchBorder}`}
        />
        <button
          type="button"
          aria-label={lang === "hi" ? "शहर सूची खोलें" : "Toggle city dropdown"}
          onMouseDown={(e) => {
            e.preventDefault();
            ensureLocations();
            setOpen((v) => !v);
          }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-lg text-maroon/60 hover:text-maroon hover:bg-maroon/5 transition-colors"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>

        {open && matches.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-40 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-gold/30 bg-cream py-1 shadow-xl editorial-scroll"
          >
            <li role="presentation" className="px-3 py-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-maroon-mid/85 border-b border-gold/15">
              <span>
                {dirIdx
                  ? `${dirIdx.count.toLocaleString("en-IN")} locations · ${dirIdx.countryCount} countries`
                  : lang === "hi" ? "भारत व विश्व के शहर लोड हो रहे हैं..." : "Loading India & world locations..."}
              </span>
              {loadingPlaces && <Loader2 className="h-3 w-3 animate-spin text-gold-dark" />}
            </li>
            {matches.map((city, index) => (
              <li key={city.id} role="presentation">
                <button
                  type="button"
                  role="option"
                  id={`${listId}-opt-${city.id}`}
                  tabIndex={-1}
                  aria-selected={index === activeIndex}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickCity(city);
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-maroon hover:bg-ivory transition-colors ${index === activeIndex ? "bg-ivory" : ""}`}
                >
                  <span className="min-w-0 truncate">
                    <strong className="font-semibold">{city.name}</strong>{" "}
                    <span className="text-maroon-mid/85">
                      {city.state}
                      {city.country !== "India" ? `, ${city.country}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-maroon-mid/85 tabular-nums">
                    {city.lat.toFixed(2)}°, {city.lng.toFixed(2)}° · {city.tzOffsetHours >= 0 ? `+${city.tzOffsetHours}` : city.tzOffsetHours}h
                  </span>
                </button>
              </li>
            ))}
            <li role="presentation" className="px-3 py-1 text-[9.5px] text-ink-muted border-t border-gold/10 text-right">
              Location index: GeoNames (CC BY 4.0)
            </li>
          </ul>
        )}
      </div>

      {/* Cascading Country -> State -> District/City dropdowns */}
      {(enableBrowseMode || browseOpen) && (
        <div className={`rounded-xl border ${compactBrowse ? "p-2.5 space-y-2" : "p-3.5 space-y-3"} ${tStyle.browseBox}`}>
          <div className={`flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider px-0.5 ${tStyle.browseTitle}`}>
            <span>{lang === "hi" ? "या देश / राज्य / शहर चुनें" : "Select Country · State · District/City"}</span>
            {dirIdx ? (
              <span className="font-mono tabular-nums">{dirIdx.countryCount} {lang === "hi" ? "देश" : "countries"}</span>
            ) : loadingPlaces ? (
              <span className="inline-flex items-center gap-1"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading...</span>
            ) : null}
          </div>
          <div className={`grid gap-2.5 ${compactBrowse ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 gap-3"}`}>
            <div className="min-w-0">
              <label htmlFor={countryId} className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${tStyle.label}`}>
                {lang === "hi" ? "देश" : "Country"}
              </label>
              <div className="relative">
                <select
                  id={countryId}
                  value={selectedCountry}
                  onChange={(e) => handleCountryChange(e.target.value)}
                  disabled={loadingPlaces && !dirIdx}
                  className={`w-full ${compactBrowse ? "min-h-[40px] py-1.5 text-xs" : "min-h-[46px] py-2.5 text-[15px]"} appearance-none rounded-xl border bg-white pl-3 pr-8 font-medium text-maroon focus:outline-none focus:ring-2 disabled:opacity-60 transition-colors cursor-pointer ${tStyle.selectBorder}`}
                >
                  {countries.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 ${tStyle.icon}`} />
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor={stateId} className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${tStyle.label}`}>
                {lang === "hi" ? "राज्य / प्रांत" : "State / Region"}
              </label>
              <div className="relative">
                <select
                  id={stateId}
                  value={selectedState}
                  onChange={(e) => handleStateChange(e.target.value)}
                  disabled={loadingPlaces && !dirIdx}
                  className={`w-full ${compactBrowse ? "min-h-[40px] py-1.5 text-xs" : "min-h-[46px] py-2.5 text-[15px]"} appearance-none rounded-xl border bg-white pl-3 pr-8 font-medium text-maroon focus:outline-none focus:ring-2 disabled:opacity-60 transition-colors cursor-pointer ${tStyle.selectBorder}`}
                >
                  {states.length === 0 ? <option value="">Loading...</option> : null}
                  {states.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 ${tStyle.icon}`} />
              </div>
            </div>
            <div className={`min-w-0 ${compactBrowse ? "" : "sm:col-span-2"}`}>
              <label htmlFor={cityId} className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${tStyle.label}`}>
                {lang === "hi" ? "ज़िला / शहर" : "District / City"}
              </label>
              <div className="relative">
                <select
                  id={cityId}
                  value={selectedCityId}
                  onChange={(e) => handleCitySelect(e.target.value)}
                  disabled={loadingPlaces && !dirIdx}
                  className={`w-full ${compactBrowse ? "min-h-[40px] py-1.5 text-xs" : "min-h-[46px] py-2.5 text-[15px]"} appearance-none rounded-xl border bg-white pl-3 pr-8 font-medium text-maroon focus:outline-none focus:ring-2 disabled:opacity-60 transition-colors cursor-pointer ${tStyle.selectBorder}`}
                >
                  <option value="">{loadingPlaces && !dirIdx ? "Loading..." : lang === "hi" ? "शहर चुनें..." : "Select city..."}</option>
                  {citiesInState.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 ${tStyle.icon}`} />
              </div>
            </div>
          </div>
        </div>
      )}

      {showCoordSummary && (
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] font-mono tabular-nums ${tStyle.coordBox}`}>
          <span>{formatCoordReadout(value.lat, value.lng, value.tzOffsetHours)}</span>
          <span className={`font-sans font-semibold ${tStyle.coordTag}`}>
            {value.tzOffsetHours === 5.5
              ? lang === "hi" ? "भारतीय समय (८२°३०' पू.)" : "IST (82°30'E)"
              : lang === "hi" ? "स्थानीय समय क्षेत्र" : "Local Zone / DST"}
          </span>
        </div>
      )}

      {showAdvanced && (
        <div className={`grid grid-cols-3 gap-2 rounded-xl border p-2.5 text-xs ${tStyle.subBox}`}>
          <div>
            <label className={`block text-[10px] uppercase ${tStyle.label}`}>Lat</label>
            <input
              aria-label="Lat"
              type="number"
              step="0.0001"
              value={value.lat}
              onChange={(e) => onChange({ ...value, lat: Number(e.target.value) || 0 })}
              className={`mt-0.5 w-full rounded-lg border px-2 py-1 text-xs tabular-nums ${tStyle.subInput}`}
            />
          </div>
          <div>
            <label className={`block text-[10px] uppercase ${tStyle.label}`}>Lng</label>
            <input
              aria-label="Lng"
              type="number"
              step="0.0001"
              value={value.lng}
              onChange={(e) => onChange({ ...value, lng: Number(e.target.value) || 0 })}
              className={`mt-0.5 w-full rounded-lg border px-2 py-1 text-xs tabular-nums ${tStyle.subInput}`}
            />
          </div>
          <div>
            <label className={`block text-[10px] uppercase ${tStyle.label}`}>TZ (UTC±)</label>
            <input
              aria-label="TZ (UTC±)"
              type="number"
              step="0.5"
              value={value.tzOffsetHours}
              onChange={(e) => onChange({ ...value, tzOffsetHours: Number(e.target.value) })}
              className={`mt-0.5 w-full rounded-lg border px-2 py-1 text-xs tabular-nums ${tStyle.subInput}`}
            />
          </div>
        </div>
      )}

      {showGhati && onTimeConverted && (
        <div className={`rounded-xl border p-3 text-xs space-y-2 ${tStyle.subBox}`}>
          <div className={`flex items-center gap-1.5 font-semibold ${tStyle.label}`}>
            <Clock className="h-3.5 w-3.5" />
            <span>{lang === "hi" ? "इष्टकाल (घटी · पल · विपल) से घड़ी समय" : "Ishtakaal (Ghati · Pal · Vipal) to Clock Time"}</span>
          </div>
          <div className="grid grid-cols-4 gap-2 items-end">
            <div>
              <label className={`block text-[10px] ${tStyle.label}`}>{lang === "hi" ? "घटी" : "Ghati"}</label>
              <input
                aria-label={lang === "hi" ? "घटी" : "Ghati"}
                type="number"
                min={0}
                max={59}
                value={ghati}
                onChange={(e) => setGhati(Number(e.target.value))}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs tabular-nums ${tStyle.subInput}`}
              />
            </div>
            <div>
              <label className={`block text-[10px] ${tStyle.label}`}>{lang === "hi" ? "पल" : "Pal"}</label>
              <input
                aria-label={lang === "hi" ? "पल" : "Pal"}
                type="number"
                min={0}
                max={59}
                value={pal}
                onChange={(e) => setPal(Number(e.target.value))}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs tabular-nums ${tStyle.subInput}`}
              />
            </div>
            <div>
              <label className={`block text-[10px] ${tStyle.label}`}>{lang === "hi" ? "विपल" : "Vipal"}</label>
              <input
                aria-label={lang === "hi" ? "विपल" : "Vipal"}
                type="number"
                min={0}
                max={59}
                value={vipal}
                onChange={(e) => setVipal(Number(e.target.value))}
                className={`w-full rounded-lg border px-2 py-1.5 text-xs tabular-nums ${tStyle.subInput}`}
              />
            </div>
            <button
              type="button"
              onClick={handleGhatiConvert}
              className={`min-h-[32px] rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${tStyle.applyBtn}`}
            >
              {lang === "hi" ? "लागू करें" : "Apply"}
            </button>
          </div>
          {ghatiResult && (
            <p className={`text-[11px] font-medium ${tone === "default" ? "text-emerald-800" : "text-emerald-300"}`}>
              {ghatiResult}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
