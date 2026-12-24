import type { Config } from "tailwindcss";

const config: Config = {
  future: {
    hoverOnlyWhenSupported: true,
  },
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
          dark: "#85560F",
        },
        vermilion: "#9E1B32",
        peacock: "#0F6B5C",
        saffron: "#C96A10",
        ink: {
          DEFAULT: "#1F1215",
          muted: "#423035",
          deep: "#2D0812",
        },
        // Used by the legal pages and the Studio panels; they were referenced in the markup but never defined, so those
        // classes silently produced no CSS.
        parchment: "#F5EEDF",
        line: "rgba(92, 17, 36, 0.14)",
        muted: "#423035",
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
        card: "0 1px 2px rgba(45, 8, 18, 0.06), 0 10px 24px -10px rgba(45, 8, 18, 0.16), 0 1px 0 rgba(255, 255, 255, 0.9) inset",
        lift: "0 4px 10px rgba(45, 8, 18, 0.09), 0 22px 44px -14px rgba(45, 8, 18, 0.26), 0 1px 0 rgba(255, 248, 224, 0.55) inset",
        gold: "0 14px 32px -10px rgba(200, 150, 62, 0.45), 0 1px 0 rgba(255, 250, 232, 0.85) inset",
      },
    },
  },
  plugins: [],
};

export default config;
