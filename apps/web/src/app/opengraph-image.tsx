import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "JustShadi | Trusted Family-First Hindu Matrimony & Kundli";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LOGO_DATA_URI = (() => {
  try {
    const buf = fs.readFileSync(path.join(process.cwd(), "public/icon-192.png"));
    return `data:image/png;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
})();

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #2D0812 0%, #440E1D 58%, #21050C 100%)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 68px",
          color: "#FAF6EF",
          fontFamily: "serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            {LOGO_DATA_URI ? (
              <img
                src={LOGO_DATA_URI}
                width={76}
                height={76}
                alt=""
                style={{ width: 76, height: 76, borderRadius: "999px" }}
              />
            ) : null}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "14px",
                padding: "10px 20px",
                borderRadius: "999px",
                border: "1px solid rgba(200,150,62,0.5)",
                background: "rgba(255,255,255,0.06)",
                fontSize: 20,
                color: "#F3DDA6",
              }}
            >
              JustShadi · Bhagyodya Matrimonial House (Est. 2005)
            </div>
          </div>
          <div style={{ fontSize: 18, color: "#E7C582" }}>New Delhi · Pan-India · NRI</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "960px" }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.08, color: "#FFFDF9" }}>
            Where Family Heritage Meets Verified Certainty.
          </div>
          <div style={{ fontSize: 28, lineHeight: 1.38, color: "#F1E7D6", fontFamily: "sans-serif" }}>
            Blue-Shield ID Verified Profiles · Bilingual 36-Guna Kundli Milan · Own &amp; Maternal Gotra Exclusion · Family Mode
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(200,150,62,0.35)",
            paddingTop: "24px",
            fontSize: 21,
            color: "#F3DDA6",
            fontFamily: "sans-serif",
          }}
        >
          <span>justshadi.in · Rohini Sector 15 Desk</span>
          <span>DPDP 2023 Safeguarded · Zero Public Contact Exposure</span>
        </div>
      </div>
    ),
    size
  );
}
