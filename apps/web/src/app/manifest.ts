import type { MetadataRoute } from "next";
import { BRAND_INFO } from "@justshadi/shared";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND_INFO.brandName} — Trusted Family-First Hindu Matrimony & Kundli`,
    short_name: BRAND_INFO.brandName,
    description:
      "Blue-Shield ID verified Indian matrimony, 36-Guna bilingual Kundli Milan, Gotra exclusion & Family Mode.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF6EF",
    theme_color: "#2D0812",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
