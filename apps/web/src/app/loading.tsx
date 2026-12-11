export default function Loading() {
  return (
    <div className="min-h-[35vh] bg-ivory" aria-busy="true" aria-label="Loading page">
      <div className="h-[2.5px] w-full overflow-hidden bg-maroon/10">
        <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-gold to-transparent animate-[shimmer_1.1s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}
