import { formatSessionDisplayName, getSessionContext, isStaffRole } from "@/lib/auth";
import { getAdminOtpChannelStatus } from "@/lib/admin-auth";
import { AdminPortalClient, type AdminPortalInitialMode } from "@/components/studio/AdminPortalClient";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const ctx = await getSessionContext();
  const initialMode: AdminPortalInitialMode = !ctx
    ? "login"
    : isStaffRole(ctx.user.role)
    ? "studio"
    : "member_conflict";

  const { deliveryMode } = getAdminOtpChannelStatus();
  const memberDisplayName =
    ctx && !isStaffRole(ctx.user.role)
      ? formatSessionDisplayName(ctx.user.role, ctx.profile?.firstName)
      : null;

  return (
    <AdminPortalClient
      initialMode={initialMode}
      deliveryMode={deliveryMode}
      memberDisplayName={memberDisplayName}
    />
  );
}
