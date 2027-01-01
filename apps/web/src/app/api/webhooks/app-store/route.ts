import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq, like } from "drizzle-orm";
import { auditLogs, membershipPlans, subscriptions, timingSafeHexEqual, webhookEvents } from "@justshadi/db";
import { MEMBERSHIP_PLANS } from "@justshadi/shared";
import { getDb, hasDatabase } from "@/lib/db";
import { fulfillStoreIapMembership, revokeStoreIapMembership } from "@/lib/billing";
import { resolveMobileSku, verifyAppleJwsChain } from "@/lib/iap-verify";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false }, { status: 503 });

  const rawBody = await req.text();
  if (rawBody.length > 512 * 1024) return NextResponse.json({ ok: false, error: "Payload too large." }, { status: 413 });

  // Authenticate either shared bearer secret (timing-safe) OR Apple signedPayload JWS x5c chain
  const expectedSecret = process.env.APP_STORE_WEBHOOK_SECRET ?? "";
  const headerSig = req.headers.get("x-apple-webhook-secret") ?? "";

  let parsedBody: { signedPayload?: string };
  try {
    parsedBody = JSON.parse(rawBody) as { signedPayload?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  interface AppleServerNotificationPayload extends Record<string, unknown> {
    notificationUUID?: string;
    notificationType?: string;
    data?: { signedTransactionInfo?: string; appAccountToken?: string };
  }

  let notification: AppleServerNotificationPayload | null = null;

  if (parsedBody.signedPayload) {
    const verified = verifyAppleJwsChain<AppleServerNotificationPayload>(parsedBody.signedPayload);
    if (!verified.ok) {
      return NextResponse.json({ ok: false, error: verified.error }, { status: 401 });
    }
    notification = verified.payload;
  } else if (expectedSecret) {
    const expectedDigest = crypto.createHash("sha256").update(expectedSecret).digest("hex");
    const gotDigest = crypto.createHash("sha256").update(headerSig).digest("hex");
    if (!headerSig || !timingSafeHexEqual(expectedDigest, gotDigest)) {
      return NextResponse.json({ ok: false, error: "Unauthorized webhook." }, { status: 401 });
    }
    notification = parsedBody as unknown as AppleServerNotificationPayload;
  } else {
    return NextResponse.json({ ok: false, error: "App Store webhook authentication missing." }, { status: 503 });
  }

  const eventId = `apple:${(notification?.notificationUUID || crypto.createHash("sha256").update(rawBody).digest("hex")).slice(0, 100)}`;
  const db = getDb();

  const [seen] = await db.select({ id: webhookEvents.eventId }).from(webhookEvents).where(eq(webhookEvents.eventId, eventId)).limit(1);
  if (seen) return NextResponse.json({ ok: true, duplicate: true });

  const nType = notification?.notificationType ?? "UNKNOWN";
  const txJws = notification?.data?.signedTransactionInfo;
  if (txJws) {
    const txVerified = verifyAppleJwsChain<{
      productId?: string;
      transactionId?: string;
      originalTransactionId?: string;
      expiresDate?: number;
      appAccountToken?: string;
    }>(txJws);

    if (txVerified.ok) {
      const tx = txVerified.payload;
      const origPrefix = `ios:${(tx.originalTransactionId || tx.transactionId || "").slice(0, 70)}`;

      if (nType === "REFUND" || nType === "REVOKE" || nType === "EXPIRED") {
        const [matched] = await db
          .select({ paymentReference: subscriptions.paymentReference })
          .from(subscriptions)
          .where(like(subscriptions.paymentReference, `${origPrefix}%`))
          .orderBy(desc(subscriptions.startsAt))
          .limit(1);
        if (matched?.paymentReference) {
          const rev = await revokeStoreIapMembership(db, matched.paymentReference, nType === "EXPIRED" ? "EXPIRED" : "REFUNDED");
          await db.insert(auditLogs).values({
            actorUserId: rev.userId,
            action: `APPLE_IAP_${nType}`,
            targetTable: "subscriptions",
            targetId: matched.paymentReference,
            metadata: { restoredEarlierPlan: rev.restoredEarlierPlan },
          });
        }
      } else if (nType === "DID_RENEW" || nType === "SUBSCRIBED") {
        const sku = tx.productId ? resolveMobileSku(tx.productId) : null;
        if (sku && tx.transactionId) {
          const [ownerSub] = await db
            .select({ userId: subscriptions.userId })
            .from(subscriptions)
            .where(like(subscriptions.paymentReference, `${origPrefix}%`))
            .orderBy(desc(subscriptions.startsAt))
            .limit(1);
          const targetUserId = ownerSub?.userId || tx.appAccountToken;
          if (targetUserId) {
            const [dbPlan] = await db.select().from(membershipPlans).where(eq(membershipPlans.code, sku.planCode)).limit(1);
            const fallback = MEMBERSHIP_PLANS.find((p) => p.code === sku.planCode);
            const amountInr =
              sku.billingCycle === "ANNUAL"
                ? (dbPlan?.annualInr ?? fallback?.annualInr ?? 6699)
                : (dbPlan?.monthlyInr ?? fallback?.monthlyInr ?? 799);
            await fulfillStoreIapMembership(db, {
              userId: targetUserId,
              actorUserId: targetUserId,
              store: "apple",
              productId: sku.productId,
              planCode: sku.planCode,
              billingCycle: sku.billingCycle,
              paymentReference: `${origPrefix}:${tx.transactionId.slice(0, 32)}`,
              amountInr,
              periodEndsAt: typeof tx.expiresDate === "number" ? new Date(tx.expiresDate) : null,
            });
          }
        }
      }
    }
  }

  await db.insert(webhookEvents).values({ eventId, provider: "apple", eventType: nType.slice(0, 60) }).onConflictDoNothing();
  return NextResponse.json({ ok: true });
}

export const POST = safeRoute(handlePOST);
