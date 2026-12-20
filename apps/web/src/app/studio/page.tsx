import { redirect } from "next/navigation";
import { getSessionContext, isStaffRole } from "@/lib/auth";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";

export const dynamic = "force-dynamic";

export default async function StudioAdminPage() {
  const ctx = await getSessionContext();
  if (!ctx || !isStaffRole(ctx.user.role)) {
    redirect("/admin");
  }
  return <StudioWorkspace />;
}
