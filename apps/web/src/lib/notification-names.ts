import { inArray } from "drizzle-orm";
import { profiles } from "@justshadi/db";
import { publicName } from "@justshadi/shared";
import type { getDb } from "./db";

/** Notifications written before names were shortened start (or end) with the actor's full first name. */
export function maskActorInTitle(title: string, firstName: string, lastName: string | null): string {
  const first = firstName.trim();
  const shown = publicName(first, lastName);
  if (!first || title.startsWith(shown)) return title;
  if (title.startsWith(`${first} `)) return `${shown}${title.slice(first.length)}`;
  if (title.endsWith(` from ${first}`)) return `${title.slice(0, -first.length)}${shown}`;
  return title;
}

export async function maskNotificationNames<T extends { actorId: string | null; userId: string; title: string }>(
  db: ReturnType<typeof getDb>,
  items: T[]
): Promise<T[]> {
  const actorIds = [...new Set(items.filter((n) => n.actorId && n.actorId !== n.userId).map((n) => n.actorId!))];
  if (actorIds.length === 0) return items;
  const rows = await db
    .select({ userId: profiles.userId, firstName: profiles.firstName, lastName: profiles.lastName })
    .from(profiles)
    .where(inArray(profiles.userId, actorIds));
  const byId = new Map(rows.map((r) => [r.userId, r]));
  return items.map((n) => {
    const actor = n.actorId && n.actorId !== n.userId ? byId.get(n.actorId) : undefined;
    return actor ? { ...n, title: maskActorInTitle(n.title, actor.firstName, actor.lastName) } : n;
  });
}
