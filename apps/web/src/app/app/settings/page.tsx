import { getSessionContext } from "@/lib/auth";
import { OwnerOnlyNotice } from "@/components/portal/OwnerOnlyNotice";
import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import PrivacySettingsClient from "@/components/portal/PrivacySettingsClient";

export const dynamic = "force-dynamic";

export default async function PrivacySettingsPage() {
  await redirectStaffFromMemberPortal();
  const acting = (await getSessionContext())?.actingAsDelegate;
  if (acting) return <OwnerOnlyNotice title="Privacy and account settings" name={acting.primaryName} />;
  return <PrivacySettingsClient />;
}
