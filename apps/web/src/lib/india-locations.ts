import { KUNDLI_CITIES, type KundliCity } from "@justshadi/kundli";

/** Tuple stored in `/data/india-locations.json` (GeoNames CC BY 4.0): [name, state, lat, lng]. */
export type IndiaLocationTuple = [name: string, state: string, lat: number, lng: number];

const CANONICAL_ALIASES: Record<string, string[]> = {
  "new delhi": ["delhi", "ncr", "dilli"],
  gurugram: ["gurgaon", "ncr"],
  bengaluru: ["bangalore"],
  mumbai: ["bombay"],
  kolkata: ["calcutta"],
  chennai: ["madras"],
  varanasi: ["banaras", "benares", "kashi"],
  prayagraj: ["allahabad"],
  vadodara: ["baroda"],
  mysuru: ["mysore"],
  mangaluru: ["mangalore"],
  kochi: ["cochin", "ernakulam"],
  thiruvananthapuram: ["trivandrum"],
  visakhapatnam: ["vizag"],
  panaji: ["panjim"],
  darjeeling: ["darjiling"],
  puducherry: ["pondicherry"],
  guwahati: ["gauhati"],
  pune: ["poona"],
  kanpur: ["cawnpore"],
  jabalpur: ["jubbulpore"],
  shimla: ["simla"],
  bardhaman: ["burdwan"],
  belagavi: ["belgaum"],
  hubballi: ["hubli"],
  kozhikode: ["calicut"],
  tiruchirappalli: ["trichy"],
  ballabhgarh: ["ballabgarh"],
  "noida extension": ["greater noida west"],
};

interface IndexedCity {
  city: KundliCity;
  nameL: string;
  stateL: string;
  countryL: string;
  aliasesL: string[];
  rank: number;
}

function slugId(name: string, state: string): string {
  return `${name}-${state}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function buildIndex(indiaTuples: IndiaLocationTuple[]): IndexedCity[] {
  const index: IndexedCity[] = [];
  const seen = new Set<string>();

  // Keep NRI / international cities from KUNDLI_CITIES, and prioritize India tuples for exact town coords.
  let rank = 0;
  for (const [name, state, lat, lng] of indiaTuples) {
    const nameL = name.toLowerCase();
    const stateL = state.toLowerCase();
    const key = `${nameL}|${stateL}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const aliases = CANONICAL_ALIASES[nameL];
    index.push({
      city: {
        id: slugId(name, state),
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
      rank: rank++,
    });
  }

  // Merge core KUNDLI_CITIES entries (all NRI hubs + any core Indian hub not yet in the tuple list).
  for (const c of KUNDLI_CITIES) {
    const nameL = c.name.toLowerCase();
    const stateL = c.state.toLowerCase();
    const key = `${nameL}|${stateL}`;
    if (seen.has(key)) continue;
    seen.add(key);
    index.push({
      city: c,
      nameL,
      stateL,
      countryL: c.country.toLowerCase(),
      aliasesL: (c.aliases ?? []).map((a) => a.toLowerCase()),
      rank: rank++,
    });
  }

  return index;
}

export function searchIndexedLocations(index: IndexedCity[], query: string, limit = 15): KundliCity[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) {
    // Show familiar core hubs first when the box is empty.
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

    if (score > 0) scored.push({ city: entry.city, score, rank: entry.rank });
  }

  scored.sort((a, b) => b.score - a.score || a.rank - b.rank);
  return scored.slice(0, limit).map((s) => s.city);
}

export function createIndiaLocationIndex(tuples: IndiaLocationTuple[]) {
  const index = buildIndex(tuples);
  return {
    count: index.length,
    search: (query: string, limit = 15) => searchIndexedLocations(index, query, limit),
  };
}

let cachedIndex: ReturnType<typeof createIndiaLocationIndex> | null = null;
let loadPromise: Promise<ReturnType<typeof createIndiaLocationIndex>> | null = null;

/** Lazily downloads `/data/india-locations.json` (GeoNames CC BY 4.0) once per session with 0 kB initial JS impact. */
export function loadIndiaLocations(): Promise<ReturnType<typeof createIndiaLocationIndex>> {
  if (cachedIndex) return Promise.resolve(cachedIndex);
  if (!loadPromise) {
    loadPromise = fetch("/data/india-locations.json", { cache: "force-cache" })
      .then((res) => {
        if (!res.ok) throw new Error("Could not load India locations");
        return res.json() as Promise<IndiaLocationTuple[]>;
      })
      .then((tuples) => {
        cachedIndex = createIndiaLocationIndex(Array.isArray(tuples) ? tuples : []);
        return cachedIndex;
      })
      .catch(() => {
        loadPromise = null;
        return createIndiaLocationIndex([]);
      });
  }
  return loadPromise;
}

export function getCachedIndiaLocations(): ReturnType<typeof createIndiaLocationIndex> | null {
  return cachedIndex;
}
