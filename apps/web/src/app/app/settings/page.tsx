import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import PrivacySettingsClient from "@/components/portal/PrivacySettingsClient";

export const dynamic = "force-dynamic";

export default async function PrivacySettingsPage() {
  await redirectStaffFromMemberPortal();
  return <PrivacySettingsClient />;
}
