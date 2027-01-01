import { desc, eq, inArray } from "drizzle-orm";
import { notifications, pushTokens } from "@justshadi/db";
import type { Db } from "./billing";

const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";
const EXPO_TOKEN_RE = /^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,200}\]$/;

export function isExpoPushToken(token: string): boolean {
  return EXPO_TOKEN_RE.test(token.trim());
}

export interface ExpoPushPayload {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

/**
 * Dispatches push notifications to all registered Expo devices for `userId`.
 * Automatically prunes tokens that Expo reports as `DeviceNotRegistered`.
 * Never throws: push delivery failure must never fail the triggering member action.
 */
export async function dispatchExpoPushForUser(
  db: Pick<Db, "select" | "delete">,
  userId: string,
  payload: ExpoPushPayload
): Promise<{ attempted: number; delivered: number }> {
  try {
    const rows = await db
      .select({ expoPushToken: pushTokens.expoPushToken })
      .from(pushTokens)
      .where(eq(pushTokens.userId, userId))
      .orderBy(desc(pushTokens.updatedAt))
      .limit(5);

    const validTokens = rows.map((r) => r.expoPushToken).filter(isExpoPushToken);
    if (validTokens.length === 0) return { attempted: 0, delivered: 0 };

    // Unit/CI environments skip outbound HTTP calls deterministically.
    if (process.env.EXPO_PUSH_DRY_RUN === "true" || process.env.NODE_ENV === "test") {
      return { attempted: validTokens.length, delivered: validTokens.length };
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const messages = validTokens.map((to) => ({
      to,
      sound: "default" as const,
      title: payload.title.slice(0, 120),
      body: payload.body.slice(0, 220),
      data: payload.data ?? {},
    }));

    const res = await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(messages),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      return { attempted: validTokens.length, delivered: 0 };
    }

    const json = (await res.json()) as {
      data?: { status?: string; details?: { error?: string } }[];
    };
    const deadTokens: string[] = [];
    let delivered = 0;

    (json.data ?? []).forEach((ticket, idx) => {
      if (ticket.status === "ok") {
        delivered += 1;
      } else if (ticket.details?.error === "DeviceNotRegistered" && validTokens[idx]) {
        deadTokens.push(validTokens[idx]!);
      }
    });

    if (deadTokens.length > 0) {
      await db.delete(pushTokens).where(inArray(pushTokens.expoPushToken, deadTokens));
    }

    return { attempted: validTokens.length, delivered };
  } catch (err) {
    console.warn("[push-sender] delivery skipped:", err instanceof Error ? err.message : "unknown");
    return { attempted: 0, delivered: 0 };
  }
}

/**
 * Inserts an in-app notification row AND sends an Expo push alert when tokens exist.
 */
export async function notifyAndPushMember(
  db: Pick<Db, "insert" | "select" | "delete">,
  args: {
    userId: string;
    actorId?: string | null;
    kind: string;
    title: string;
    body: string;
    href?: string;
    data?: Record<string, unknown>;
  }
): Promise<{ attempted: number; delivered: number }> {
  const href = args.href ?? "/app";
  await db.insert(notifications).values({
    userId: args.userId,
    actorId: args.actorId ?? null,
    kind: args.kind,
    title: args.title.slice(0, 160),
    body: args.body,
    href: href.slice(0, 200),
  });
  return dispatchExpoPushForUser(db, args.userId, {
    title: args.title,
    body: args.body,
    data: { kind: args.kind, href, ...(args.data ?? {}) },
  });
}
