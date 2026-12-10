"use client";

export default function GlobalErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ backgroundColor: "#FAF6EF", color: "#2D0812", fontFamily: "system-ui, sans-serif", margin: 0 }}>
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
          <div style={{ maxWidth: "420px", background: "#FFFDF9", border: "1px solid rgba(45,8,18,0.15)", borderRadius: "24px", padding: "32px", textAlign: "center" }}>
            <h1 style={{ fontSize: "22px", fontWeight: 700, margin: "0 0 12px" }}>JustShadi Service Interrupted</h1>
            <p style={{ fontSize: "14px", opacity: 0.8, lineHeight: 1.5, margin: "0 0 20px" }}>
              Please reload this view or call our Delhi NCR support desk on 011-41424098.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ background: "#2D0812", color: "#FFFFFF", border: 0, borderRadius: "9999px", padding: "10px 20px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}
            >
              Reload Application
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
