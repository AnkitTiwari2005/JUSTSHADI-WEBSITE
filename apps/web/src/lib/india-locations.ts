import { KUNDLI_CITIES, type KundliCity } from "@justshadi/kundli";

/** Tuple stored in `/data/india-locations.json` (GeoNames CC BY 4.0): [name, state, lat, lng]. */
export type IndiaLocationTuple = [name: string, state: string, lat: number, lng: number];

/** Tuple stored in `/data/world-locations.json` (GeoNames CC BY 4.0): [name, state, country, lat, lng, tzOffsetHours]. */
export type WorldLocationTuple = [name: string, state: string, country: string, lat: number, lng: number, tzOffsetHours: number];

const CANONICAL_ALIASES: Record<string, string[]> = {
  "new delhi|india": ["delhi", "ncr", "dilli"],
  "gurugram|india": ["gurgaon", "ncr"],
  "bengaluru|india": ["bangalore"],
  "mumbai|india": ["bombay"],
  "kolkata|india": ["calcutta"],
  "chennai|india": ["madras"],
  "varanasi|india": ["banaras", "benares", "kashi"],
  "prayagraj|india": ["allahabad"],
  "vadodara|india": ["baroda"],
  "mysuru|india": ["mysore"],
  "mangaluru|india": ["mangalore"],
  "kochi|india": ["cochin", "ernakulam"],
  "thiruvananthapuram|india": ["trivandrum"],
  "visakhapatnam|india": ["vizag"],
  "panaji|india": ["panjim"],
  "darjeeling|india": ["darjiling"],
  "puducherry|india": ["pondicherry"],
  "guwahati|india": ["gauhati"],
  "pune|india": ["poona"],
  "kanpur|india": ["cawnpore"],
  "jabalpur|india": ["jubbulpore"],
  "shimla|india": ["simla"],
  "bardhaman|india": ["burdwan"],
  "belagavi|india": ["belgaum"],
  "hubballi|india": ["hubli"],
  "kozhikode|india": ["calicut"],
  "tiruchirappalli|india": ["trichy"],
  "ballabhgarh|india": ["ballabgarh"],
  "noida extension|india": ["greater noida west"],
  "new york|united states": ["nyc", "manhattan"],
  "london|united kingdom": ["uk", "england"],
  "dubai|uae": ["uae", "emirates"],
};

const PRIORITY_COUNTRIES = [
  "India",
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "UAE",
  "Singapore",
  "New Zealand",
  "Germany",
  "France",
  "Netherlands",
  "Ireland",
  "Nepal",
  "Sri Lanka",
  "Japan",
  "Qatar",
  "Saudi Arabia",
  "Oman",
  "Kuwait",
  "Bahrain",
  "Switzerland",
];

function formatTzLabel(tzOffsetHours: number): string {
  if (tzOffsetHours === 5.5) return "IST (+05:30)";
  const sign = tzOffsetHours >= 0 ? "+" : "-";
  const abs = Math.abs(tzOffsetHours);
  const h = Math.floor(abs);
  const m = Math.round((abs - h) * 60);
  return `UTC${sign}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

interface IndexedCity {
  city: KundliCity;
  nameL: string;
  stateL: string;
  countryL: string;
  aliasesL: string[];
  isCoreHub: boolean;
  rank: number;
}

function slugId(name: string, state: string, country = "india"): string {
  return `${name}-${state}-${country}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildIndex(indiaTuples: IndiaLocationTuple[], worldTuples: WorldLocationTuple[] = []): IndexedCity[] {
  const index: IndexedCity[] = [];
  const seen = new Set<string>();

  const coreHubKeys = new Set(
    KUNDLI_CITIES.map((c) => `${c.name.toLowerCase()}|${c.state.toLowerCase()}|${c.country.toLowerCase()}`)
  );

  let rank = 0;
  for (const [name, state, lat, lng] of indiaTuples) {
    const nameL = name.toLowerCase();
    const stateL = state.toLowerCase();
    const key = `${nameL}|${stateL}|india`;
    if (seen.has(key)) continue;
    seen.add(key);
    const aliases = CANONICAL_ALIASES[`${nameL}|india`];
    index.push({
      city: {
        id: slugId(name, state, "in"),
        name,
        state,
        country: "India",
        lat,
        lng,
        tzOffsetHours: 5.5,
        tzLabel: "IST (+05:30)",
        aliases,
      },
      nameL,
      stateL,
      countryL: "india",
      aliasesL: aliases ?? [],
      isCoreHub: coreHubKeys.has(key),
      rank: rank++,
    });
  }

  for (const [name, state, country, lat, lng, tzOffsetHours] of worldTuples) {
    const nameL = name.toLowerCase();
    const stateL = state.toLowerCase();
    const countryL = country.toLowerCase();
    const key = `${nameL}|${stateL}|${countryL}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const aliases = CANONICAL_ALIASES[`${nameL}|${countryL}`];
    index.push({
      city: {
        id: slugId(name, state, country),
        name,
        state,
        country,
        lat,
        lng,
        tzOffsetHours,
        tzLabel: formatTzLabel(tzOffsetHours),
        aliases,
      },
      nameL,
      stateL,
      countryL,
      aliasesL: aliases ?? [],
      isCoreHub: coreHubKeys.has(key),
      rank: rank++,
    });
  }

  // Merge core KUNDLI_CITIES entries (ensures every baseline hub is always present).
  for (const c of KUNDLI_CITIES) {
    const nameL = c.name.toLowerCase();
    const stateL = c.state.toLowerCase();
    const countryL = c.country.toLowerCase();
    const key = `${nameL}|${stateL}|${countryL}`;
    if (seen.has(key)) continue;
    seen.add(key);
    index.push({
      city: c,
      nameL,
      stateL,
      countryL,
      aliasesL: (c.aliases ?? []).map((a) => a.toLowerCase()),
      isCoreHub: true,
      rank: rank++,
    });
  }

  return index;
}

export function searchIndexedLocations(index: IndexedCity[], query: string, limit = 15): KundliCity[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) {
    return KUNDLI_CITIES.slice(0, limit);
  }
  const tokens = q.split(/[\s,]+/).filter(Boolean);
  const scored: { city: KundliCity; score: number; rank: number }[] = [];

  for (const entry of index) {
    const { nameL, stateL, countryL, aliasesL } = entry;
    let score = 0;

    if (nameL === q) score = 120;
    else if (aliasesL.some((a) => a === q)) score = 110;
    else if (nameL.startsWith(q)) score = 95;
    else if (aliasesL.some((a) => a.startsWith(q))) score = 85;
    else if (nameL.includes(q)) score = 68;
    else if (aliasesL.some((a) => a.includes(q))) score = 58;
    else if (tokens.length > 1) {
      const hay = `${nameL} ${stateL} ${countryL} ${aliasesL.join(" ")}`;
      if (tokens.every((t) => hay.includes(t))) {
        score = nameL.startsWith(tokens[0]!) ? 90 : 72;
      }
    } else if (stateL.startsWith(q) || countryL.startsWith(q)) {
      score = 40;
    } else if (stateL.includes(q) || countryL.includes(q)) {
      score = 25;
    }

    if (score > 0) scored.push({ city: entry.city, score: score + (entry.isCoreHub ? 3 : 0), rank: entry.rank });
  }

  scored.sort((a, b) => b.score - a.score || a.rank - b.rank);
  return scored.slice(0, limit).map((s) => s.city);
}

export interface LocationDirectoryIndex {
  count: number;
  countryCount: number;
  search: (query: string, limit?: number) => KundliCity[];
  getCountries: () => string[];
  getStates: (country: string) => string[];
  getCities: (country: string, state: string) => KundliCity[];
}

export function createIndiaLocationIndex(
  indiaTuples: IndiaLocationTuple[],
  worldTuples: WorldLocationTuple[] = []
): LocationDirectoryIndex {
  const index = buildIndex(indiaTuples, worldTuples);

  // Precompute Country -> State -> Cities tree for instant cascading dropdowns
  const tree = new Map<string, Map<string, KundliCity[]>>();
  for (const item of index) {
    const { country, state } = item.city;
    let statesMap = tree.get(country);
    if (!statesMap) {
      statesMap = new Map();
      tree.set(country, statesMap);
    }
    let list = statesMap.get(state);
    if (!list) {
      list = [];
      statesMap.set(state, list);
    }
    list.push(item.city);
  }

  const allCountries = Array.from(tree.keys()).sort((a, b) => {
    const ia = PRIORITY_COUNTRIES.indexOf(a);
    const ib = PRIORITY_COUNTRIES.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  const statesCache = new Map<string, string[]>();
  const citiesCache = new Map<string, KundliCity[]>();

  return {
    count: index.length,
    countryCount: allCountries.length,
    search: (query: string, limit = 15) => searchIndexedLocations(index, query, limit),
    getCountries: () => allCountries,
    getStates: (country: string) => {
      if (!country) return [];
      const cached = statesCache.get(country);
      if (cached) return cached;
      const statesMap = tree.get(country);
      const list = statesMap ? Array.from(statesMap.keys()).sort((a, b) => a.localeCompare(b)) : [];
      statesCache.set(country, list);
      return list;
    },
    getCities: (country: string, state: string) => {
      if (!country || !state) return [];
      const cacheKey = `${country}|${state}`;
      const cached = citiesCache.get(cacheKey);
      if (cached) return cached;
      const raw = tree.get(country)?.get(state) ?? [];
      const sorted = [...raw].sort((a, b) => a.name.localeCompare(b.name));
      citiesCache.set(cacheKey, sorted);
      return sorted;
    },
  };
}

let cachedIndex: LocationDirectoryIndex | null = null;
let loadPromise: Promise<LocationDirectoryIndex> | null = null;

/** Lazily downloads `/data/india-locations.json` + `/data/world-locations.json` (GeoNames CC BY 4.0) once per session. */
export function loadIndiaLocations(): Promise<LocationDirectoryIndex> {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (!loadPromise) {
    loadPromise = Promise.all([
      fetch("/data/india-locations.json", { cache: "force-cache" })
        .then((res) => (res.ok ? (res.json() as Promise<IndiaLocationTuple[]>) : []))
        .catch(() => [] as IndiaLocationTuple[]),
      fetch("/data/world-locations.json", { cache: "force-cache" })
        .then((res) => (res.ok ? (res.json() as Promise<WorldLocationTuple[]>) : []))
        .catch(() => [] as WorldLocationTuple[]),
    ])
      .then(([indiaTuples, worldTuples]) => {
        cachedIndex = createIndiaLocationIndex(
          Array.isArray(indiaTuples) ? indiaTuples : [],
          Array.isArray(worldTuples) ? worldTuples : []
        );
        return cachedIndex;
      })
      .catch(() => {
        loadPromise = null;
        return createIndiaLocationIndex([], []);
      });
  }
  return loadPromise;
}

export function getCachedIndiaLocations(): LocationDirectoryIndex | null {
  return cachedIndex;
}
