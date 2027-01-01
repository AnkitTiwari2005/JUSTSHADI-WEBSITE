import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { desc, eq, like } from "drizzle-orm";
import { auditLogs, subscriptions, timingSafeHexEqual, webhookEvents } from "@justshadi/db";
import { getDb, hasDatabase } from "@/lib/db";
import { revokeStoreIapMembership } from "@/lib/billing";
import { verifyGooglePlayPurchase } from "@/lib/iap-verify";
import { safeRoute } from "@/lib/api-safe";

async function handlePOST(req: Request) {
  if (!hasDatabase()) return NextResponse.json({ ok: false }, { status: 503 });

  const secret = process.env.PLAY_BILLING_WEBHOOK_SECRET ?? "";
  if (!secret) {
    return NextResponse.json({ ok: false, error: "Play webhook secret not configured." }, { status: 503 });
  }
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : (req.headers.get("x-play-webhook-secret") ?? "");
  const expectedDigest = crypto.createHash("sha256").update(secret).digest("hex");
  const gotDigest = crypto.createHash("sha256").update(token).digest("hex");
  if (!token || !timingSafeHexEqual(expectedDigest, gotDigest)) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const rawBody = await req.text();
  if (rawBody.length > 512 * 1024) return NextResponse.json({ ok: false, error: "Payload too large." }, { status: 413 });

  let envelope: { message?: { messageId?: string; data?: string } };
  try {
    envelope = JSON.parse(rawBody) as { message?: { messageId?: string; data?: string } };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const eventId = `gp:${(envelope.message?.messageId || crypto.createHash("sha256").update(rawBody).digest("hex")).slice(0, 100)}`;
  const db = getDb();
  const [seen] = await db.select({ id: webhookEvents.eventId }).from(webhookEvents).where(eq(webhookEvents.eventId, eventId)).limit(1);
  if (seen) return NextResponse.json({ ok: true, duplicate: true });

  let nTypeStr = "UNKNOWN";
  const encoded = envelope.message?.data;
  if (encoded) {
    try {
      const payload = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as {
        packageName?: string;
        subscriptionNotification?: { notificationType?: number; purchaseToken?: string; subscriptionId?: string };
      };
      const subNote = payload.subscriptionNotification;
      const nType = subNote?.notificationType ?? 0;
      nTypeStr = `TYPE_${nType}`;
      const purchaseToken = subNote?.purchaseToken?.trim();

      if (purchaseToken) {
        const tokenHash = crypto.createHash("sha256").update(purchaseToken).digest("hex").slice(0, 48);
        const [matched] = await db
          .select({ paymentReference: subscriptions.paymentReference, userId: subscriptions.userId })
          .from(subscriptions)
          .where(like(subscriptions.paymentReference, `gp:${tokenHash}%`))
          .orderBy(desc(subscriptions.startsAt))
          .limit(1);

        // 12 = SUBSCRIPTION_REVOKED, 13 = SUBSCRIPTION_EXPIRED
        if ((nType === 12 || nType === 13) && matched?.paymentReference) {
          const rev = await revokeStoreIapMembership(db, matched.paymentReference, nType === 12 ? "REVOKED" : "EXPIRED");
          await db.insert(auditLogs).values({
            actorUserId: rev.userId,
            action: nType === 12 ? "GOOGLE_IAP_REVOKED" : "GOOGLE_IAP_EXPIRED",
            targetTable: "subscriptions",
            targetId: matched.paymentReference,
            metadata: { restoredEarlierPlan: rev.restoredEarlierPlan },
          });
        } else if (nType === 2 && subNote?.subscriptionId) {
          // 2 = SUBSCRIPTION_RENEWED
          await verifyGooglePlayPurchase({
            productId: subNote.subscriptionId,
            purchaseToken,
            packageName: payload.packageName,
          }).catch(() => {});
        }
      }
    } catch {
      // Malformed base64 Pub/Sub message data
    }
  }

  await db.insert(webhookEvents).values({ eventId, provider: "google", eventType: nTypeStr.slice(0, 60) }).onConflictDoNothing();
  return NextResponse.json({ ok: true });
}

export const POST = safeRoute(handlePOST);
