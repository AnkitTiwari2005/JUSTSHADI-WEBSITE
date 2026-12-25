import { isStaffRole, type SessionContext } from "@/lib/auth";

/**
 * Who a signed-in member is looking for when they have not chosen for themselves:
 * a groom's profile is shown brides, and a bride's profile is shown grooms.
 * For a family delegate this follows the member they are acting for.
 * Returns null for guests, staff and accounts without a profile, who see everyone.
 */
export function defaultLookingFor(ctx: SessionContext | null | undefined): "bride" | "groom" | null {
  if (!ctx?.profile || isStaffRole(ctx.user.role)) return null;
  if (ctx.profile.gender === "groom") return "bride";
  if (ctx.profile.gender === "bride") return "groom";
  return null;
}

/**
 * A prospective match that fails a Must-Have rule (the member's or the other side's), such as a same-gotra
 * exclusion. Discovery screens leave these out. Profiles of the gender the member is not looking for are
 * never treated as hidden, so browsing "All" still works.
 */
export function failsMustHaves(
  profile: { gender: string; match?: { eligible?: boolean } | null },
  lookingFor: "bride" | "groom" | null
): boolean {
  return lookingFor !== null && profile.gender === lookingFor && profile.match?.eligible === false;
}
