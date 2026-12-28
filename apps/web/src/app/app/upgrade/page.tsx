import { getSessionContext } from "@/lib/auth";
import { OwnerOnlyNotice } from "@/components/portal/OwnerOnlyNotice";
import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import UpgradeClient from "@/components/portal/UpgradeClient";

export const dynamic = "force-dynamic";

export default async function UpgradePage() {
  await redirectStaffFromMemberPortal();
  const acting = (await getSessionContext())?.actingAsDelegate;
  if (acting) return <OwnerOnlyNotice title="Membership and billing" name={acting.primaryName} />;
  return <UpgradeClient />;
}
