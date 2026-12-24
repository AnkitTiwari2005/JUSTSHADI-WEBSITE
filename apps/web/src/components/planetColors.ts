export interface PlanetColorStyle {
  /** High-contrast primary stroke/text hex on light parchment & white paper */
  ink: string;
  /** Subtle pastel badge fill */
  bg: string;
  /** Crisp hairline border tint */
  border: string;
  /** Dot fill */
  dot: string;
}

const DEFAULT_STYLE: PlanetColorStyle = {
  ink: "#2D0812",
  bg: "#FAF6EF",
  border: "#D8C39A",
  dot: "#8B1D24",
};

/**
 * Classical Jyotish 9-Graha color system calibrated for WCAG AA contrast
 * on JustShadi ivory/cream surfaces and crisp colour PDF printing.
 */
export const PLANET_COLORS: Record<string, PlanetColorStyle> = {
  Sun: { ink: "#B45309", bg: "#FFF7ED", border: "#FDBA74", dot: "#EA580C" },
  Moon: { ink: "#1D4ED8", bg: "#EFF6FF", border: "#93C5FD", dot: "#2563EB" },
  Mars: { ink: "#B91C1C", bg: "#FEF2F2", border: "#FCA5A5", dot: "#DC2626" },
  Mercury: { ink: "#047857", bg: "#ECFDF5", border: "#6EE7B7", dot: "#059669" },
  Jupiter: { ink: "#92400E", bg: "#FFFBEB", border: "#FCD34D", dot: "#D97706" },
  Venus: { ink: "#9D174D", bg: "#FDF2F8", border: "#F9A8D4", dot: "#DB2777" },
  Saturn: { ink: "#1E3A8A", bg: "#EEF2FF", border: "#A5B4FC", dot: "#312E81" },
  Rahu: { ink: "#6D28D9", bg: "#F5F3FF", border: "#C4B5FD", dot: "#7C3AED" },
  Ketu: { ink: "#7C2D12", bg: "#FEF3C7", border: "#FBBF24", dot: "#B45309" },
};

export function getPlanetColor(key?: string): PlanetColorStyle {
  if (!key) return DEFAULT_STYLE;
  return PLANET_COLORS[key] ?? DEFAULT_STYLE;
}
