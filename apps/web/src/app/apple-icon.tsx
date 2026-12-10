import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #2D0812 0%, #561326 100%)",
          borderRadius: "38px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          border: "4px solid #C8963E",
          color: "#F3DDA6",
          fontFamily: "serif",
        }}
      >
        <div style={{ fontSize: 66, fontWeight: 700, letterSpacing: "-2px" }}>JS</div>
        <div style={{ fontSize: 16, letterSpacing: "3px", color: "#FAF6EF", marginTop: 2 }}>EST. 2005</div>
      </div>
    ),
    size
  );
}
