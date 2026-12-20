import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import MemberDashboardClient from "@/components/portal/MemberDashboardClient";

export const dynamic = "force-dynamic";

export default async function MemberAppPage() {
  await redirectStaffFromMemberPortal();
  return <MemberDashboardClient />;
}
