import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import FamilyModeClient from "@/components/portal/FamilyModeClient";

export const dynamic = "force-dynamic";

export default async function FamilyModePage() {
  await redirectStaffFromMemberPortal();
  return <FamilyModeClient />;
}
