import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { profileMedia, profilePrompts, users } from "@justshadi/db";
import { getSessionContext } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { redirectStaffFromMemberPortal } from "@/lib/server-guards";
import { MyProfileClient } from "@/components/portal/MyProfileClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Profile" };

export default async function MyProfilePage() {
  await redirectStaffFromMemberPortal();
  const ctx = await getSessionContext();

  if (!ctx?.profile) {
    return (
      <div className="pb-16 pt-6 text-center space-y-4 min-h-[60vh]">
        <p className="text-base text-ink-muted">Sign in to see and edit your biodata.</p>
        <Link href="/login?next=%2Fapp%2Fprofile" className="inline-flex min-h-[46px] items-center px-7 rounded-full bg-maroon-deep text-ivory text-sm font-bold">
          Sign In →
        </Link>
      </div>
    );
  }

  const db = getDb();
  const ownerId = ctx.effectiveUserId;
  const [media, prompts, [owner]] = await Promise.all([
    db.select().from(profileMedia).where(eq(profileMedia.userId, ownerId)).orderBy(desc(profileMedia.isPrimary), asc(profileMedia.createdAt)),
    db.select().from(profilePrompts).where(eq(profilePrompts.userId, ownerId)).orderBy(asc(profilePrompts.slot)),
    db.select({ memberCode: users.memberCode }).from(users).where(eq(users.id, ownerId)).limit(1),
  ]);

  const photos = media
    .filter((m) => m.mediaType === "PHOTO" && m.approvalStatus !== "REJECTED")
    .map((m) => ({
      id: m.id,
      pending: m.approvalStatus !== "APPROVED",
      url: m.storageKeyWatermarked?.startsWith("/images/") ? m.storageKeyWatermarked : `/api/media/${m.id}`,
    }));

  const { matchDnaVector: _vector, createdAt: _created, updatedAt: _updated, boostedUntil: _boost, ...profile } = ctx.profile;

  return (
    <MyProfileClient
      profile={profile}
      memberCode={owner?.memberCode ?? ""}
      photos={photos}
      prompts={prompts.map((p) => ({ q: p.promptQuestion, a: p.promptAnswer }))}
      preferences={
        ctx.preferences
          ? {
              ageMin: ctx.preferences.ageMin,
              ageMax: ctx.preferences.ageMax,
              heightMinCm: ctx.preferences.heightMinCm,
              heightMaxCm: ctx.preferences.heightMaxCm,
              communities: ctx.preferences.acceptedCommunities ?? [],
              excludeSameGotra: ctx.preferences.excludeSameGotra,
            }
          : null
      }
      familyView={Boolean(ctx.actingAsDelegate)}
      canEdit={!ctx.actingAsDelegate || ctx.actingAsDelegate.permissions.canEditProfile === true}
    />
  );
}
