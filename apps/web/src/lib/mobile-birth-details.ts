import { computePersonChart, findCityByName, type ExtendedKundliInput } from "@justshadi/kundli";

/** Birth details sent by the mobile app, checked before a booklet is made from them. */

/** A booklet is only as good as its birth details: anything missing or unreadable is refused, never filled in. */
export class BirthDetailsError extends Error {}

export function sanitizePerson(raw: unknown, fallbackName: string, defaultGender: "male" | "female"): ExtendedKundliInput {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const mode = src.mode === "nakshatra" || src.mode === "name" ? src.mode : "birth";
  const ayanamsa = src.ayanamsa === "raman" ? "raman" : "lahiri";
  const rahuMode = src.rahuMode === "mean" ? "mean" : "true";
  const gender = src.gender === "female" ? "female" : src.gender === "male" ? "male" : defaultGender;

  const str = (v: unknown, maxLen: number) =>
    typeof v === "string" ? v.trim().slice(0, maxLen) : undefined;
  const num = (v: unknown, min: number, max: number) => {
    if (v === null || v === undefined || v === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
  };

  const name = str(src.name, 80);
  const label = name || fallbackName;
  const rawTime = str(src.time, 8);
  const timeParts = rawTime ? /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(rawTime) : null;
  const place = str(src.place, 100);
  let lat = num(src.lat, -90, 90);
  let lng = num(src.lng, -180, 180);
  let tzOffsetHours = num(src.tzOffsetHours, -12, 14);
  let tzName = str(src.tzName, 64);
  const nakshatraIndex = num(src.nakshatraIndex, 0, 26);

  const city = place
    ? findCityByName(place) ?? findCityByName(place.split(",")[0]?.trim())
    : undefined;
  if (city?.tzName && !tzName) {
    tzName = city.tzName;
  }

  if (mode === "birth") {
    if (lat === undefined || lng === undefined) {
      if (!city) throw new BirthDetailsError(`Choose the birth place from the list for ${label}.`);
      lat = city.lat;
      lng = city.lng;
      tzOffsetHours ??= city.tzOffsetHours;
    }
  } else if (mode === "nakshatra" && nakshatraIndex === undefined) {
    throw new BirthDetailsError(`Choose the Nakshatra for ${label}.`);
  } else if (mode === "name" && !name) {
    throw new BirthDetailsError("Type the name to work out the Nakshatra from it.");
  }

  const person: ExtendedKundliInput = {
    name: label,
    mode,
    dob: str(src.dob, 10),
    time: timeParts ? `${timeParts[1]!.padStart(2, "0")}:${timeParts[2]}` : rawTime,
    timeUnknown: Boolean(src.timeUnknown),
    place: place ?? "",
    lat,
    lng,
    tzOffsetHours,
    tzName,
    rashiIndex: num(src.rashiIndex, 0, 11),
    nakshatraIndex,
    charan: num(src.charan, 1, 4),
    ayanamsa,
    rahuMode,
    gender,
  };
  // The engine names what is wrong (date missing, no such calendar date, time missing ...); pass that on.
  try {
    computePersonChart(person);
  } catch (err) {
    throw new BirthDetailsError(err instanceof Error ? err.message : `Check the birth details for ${label}.`);
  }
  return person;
}

/** Manglik is read from where Mars stood at birth; a name or star alone cannot answer it (the website asks too). */
export function sanitizeManglikPerson(raw: unknown, fallbackName: string): ExtendedKundliInput {
  const person = sanitizePerson(raw, fallbackName, "male");
  if (person.mode !== "birth") {
    throw new BirthDetailsError("The Manglik check needs the date, time and place of birth.");
  }
  return person;
}
