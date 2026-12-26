import { PageSkeleton } from "@/components/PageSkeleton";

export default function Loading() {
  return (
    <div className="py-10 bg-ivory min-h-[80vh]">
      <PageSkeleton cards={6} />
    </div>
  );
}
