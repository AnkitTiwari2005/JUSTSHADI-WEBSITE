import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import UpgradeClient from "@/components/portal/UpgradeClient";

export const dynamic = "force-dynamic";

export default async function UpgradePage() {
  await redirectStaffFromMemberPortal();
  return <UpgradeClient />;
}
