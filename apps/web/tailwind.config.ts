import type { Config } from "tailwindcss";

const config: Config = {
  future: {
    hoverOnlyWhenSupported: true,
  },
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ivory: "rgb(var(--c-ivory) / <alpha-value>)",
        "ivory-deep": "rgb(var(--c-ivory-deep) / <alpha-value>)",
        cream: "rgb(var(--c-cream) / <alpha-value>)",
        maroon: {
          DEFAULT: "rgb(var(--c-maroon) / <alpha-value>)",
          deep: "rgb(var(--c-maroon-deep) / <alpha-value>)",
          mid: "rgb(var(--c-maroon-mid) / <alpha-value>)",
          soft: "rgb(var(--c-maroon-soft) / <alpha-value>)",
        },
        gold: {
          DEFAULT: "rgb(var(--c-gold) / <alpha-value>)",
          soft: "rgb(var(--c-gold-soft) / <alpha-value>)",
          dark: "rgb(var(--c-gold-dark) / <alpha-value>)",
        },
        vermilion: "rgb(var(--c-vermilion) / <alpha-value>)",
        peacock: "rgb(var(--c-peacock) / <alpha-value>)",
        saffron: "rgb(var(--c-saffron) / <alpha-value>)",
        ink: {
          DEFAULT: "rgb(var(--c-ink) / <alpha-value>)",
          muted: "rgb(var(--c-ink-muted) / <alpha-value>)",
          deep: "rgb(var(--c-maroon-deep) / <alpha-value>)",
        },
        // Used by the legal pages and the Studio panels; keep RGB variable-backed so Print/PDF stays classic Patrika.
        parchment: "rgb(var(--c-parchment) / <alpha-value>)",
        line: "rgb(var(--c-maroon) / 0.14)",
        muted: "rgb(var(--c-ink-muted) / <alpha-value>)",
      },
      // Extra opacity steps the design already uses (e.g. border-maroon/12). Tailwind's built-in scale has no 8, 12 or 92, so
      // those classes used to generate nothing.
      opacity: {
        "8": "0.08",
        "12": "0.12",
        "92": "0.92",
      },
      fontFamily: {
        serif: ["var(--font-serif-display)", "Georgia", "serif"],
        sans: ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        dev: ["var(--font-devanagari)", "var(--font-serif-display)", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgb(var(--c-maroon-deep) / 0.06), 0 10px 24px -10px rgb(var(--c-maroon-deep) / 0.16), 0 1px 0 rgba(255, 255, 255, 0.9) inset",
        lift: "0 4px 10px rgb(var(--c-maroon-deep) / 0.09), 0 22px 44px -14px rgb(var(--c-maroon-deep) / 0.24), 0 1px 0 rgb(var(--c-gold-soft) / 0.35) inset",
        gold: "0 14px 32px -10px rgb(var(--c-gold) / 0.42), 0 1px 0 rgba(255, 250, 232, 0.85) inset",
      },
    },
  },
  plugins: [],
};

export default config;
