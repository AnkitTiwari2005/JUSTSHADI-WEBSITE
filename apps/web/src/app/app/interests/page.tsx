import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import InterestsHubClient from "@/components/portal/InterestsHubClient";

export const dynamic = "force-dynamic";

export default async function InterestsHubPage() {
  await redirectStaffFromMemberPortal();
  return <InterestsHubClient />;
}
