/** Shown while a free astrology tool still holds its example birth details, so nobody mistakes the chart for their own. */
export function SampleDataNotice({ lang }: { lang: "en" | "hi" }) {
  return (
    <p role="note" className="rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-950">
      {lang === "hi"
        ? "यह केवल नमूना (उदाहरण) कुंडली है। अपनी कुंडली देखने के लिए अपना जन्म विवरण भरें।"
        : "This is a sample chart, not yours. Enter your own birth details to see your results."}
    </p>
  );
}
