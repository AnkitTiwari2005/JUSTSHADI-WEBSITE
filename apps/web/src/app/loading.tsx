export default function Loading() {
  return (
    <div className="min-h-[60vh] bg-ivory px-4 py-12 flex items-center justify-center" aria-busy="true" aria-label="Loading page">
      <div className="max-w-md w-full rounded-3xl border border-maroon/10 bg-cream p-6 space-y-3 animate-pulse">
        <div className="h-3 w-28 rounded-full bg-maroon/10" />
        <div className="h-6 w-3/4 rounded-full bg-maroon/10" />
        <div className="h-3 w-full rounded-full bg-ivory-deep" />
        <div className="h-3 w-5/6 rounded-full bg-ivory-deep" />
      </div>
    </div>
  );
}
