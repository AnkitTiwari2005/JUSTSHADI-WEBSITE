import { redirect } from "next/navigation";
import { getSessionContext, isStaffRole } from "@/lib/auth";

export async function redirectStaffFromMemberPortal() {
  const ctx = await getSessionContext();
  if (ctx && isStaffRole(ctx.user.role)) {
    redirect("/studio");
  }
}
