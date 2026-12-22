import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#FAF6EF",
        "ivory-deep": "#F1E7D6",
        cream: "#FFFDF9",
        maroon: {
          DEFAULT: "#5C1124",
          deep: "#2D0812",
          mid: "#4A0E1C",
          soft: "#7C2238",
        },
        gold: {
          DEFAULT: "#C8963E",
          soft: "#E7C983",
          dark: "#8C5E14",
        },
        ink: {
          DEFAULT: "#221619",
          muted: "#59464B",
          deep: "#2D0812",
        },
        // Used by the legal pages and the Studio panels; they were referenced in the markup but never defined, so those
        // classes silently produced no CSS.
        parchment: "#F5EEDF",
        line: "rgba(92, 17, 36, 0.12)",
        muted: "#59464B",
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
        card: "0 12px 32px -14px rgba(45, 8, 18, 0.11)",
        lift: "0 24px 48px -18px rgba(45, 8, 18, 0.22)",
        gold: "0 16px 36px -12px rgba(200, 150, 62, 0.42)",
      },
    },
  },
  plugins: [],
};

export default config;
