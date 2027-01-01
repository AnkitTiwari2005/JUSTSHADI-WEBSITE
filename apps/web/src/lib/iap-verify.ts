import crypto from "node:crypto";
import { timingSafeHexEqual } from "@justshadi/db";

export interface StoreSkuMeta {
  productId: string;
  planCode: "SILVER" | "GOLD" | "PLATINUM" | "ELITE";
  billingCycle: "MONTHLY" | "ANNUAL";
}

export const MOBILE_IAP_SKUS: Record<string, StoreSkuMeta> = {
  "in.justshadi.silver.monthly": { productId: "in.justshadi.silver.monthly", planCode: "SILVER", billingCycle: "MONTHLY" },
  "in.justshadi.silver.annual": { productId: "in.justshadi.silver.annual", planCode: "SILVER", billingCycle: "ANNUAL" },
  "in.justshadi.gold.monthly": { productId: "in.justshadi.gold.monthly", planCode: "GOLD", billingCycle: "MONTHLY" },
  "in.justshadi.gold.annual": { productId: "in.justshadi.gold.annual", planCode: "GOLD", billingCycle: "ANNUAL" },
  "in.justshadi.platinum.monthly": { productId: "in.justshadi.platinum.monthly", planCode: "PLATINUM", billingCycle: "MONTHLY" },
  "in.justshadi.platinum.annual": { productId: "in.justshadi.platinum.annual", planCode: "PLATINUM", billingCycle: "ANNUAL" },
  "in.justshadi.elite.monthly": { productId: "in.justshadi.elite.monthly", planCode: "ELITE", billingCycle: "MONTHLY" },
  "in.justshadi.elite.annual": { productId: "in.justshadi.elite.annual", planCode: "ELITE", billingCycle: "ANNUAL" },
};

export function resolveMobileSku(productId: string): StoreSkuMeta | null {
  return MOBILE_IAP_SKUS[productId.trim()] ?? null;
}

export function sandboxIapAllowed(): boolean {
  if (process.env.APPLE_IAP_PRIVATE_KEY || process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) return false;
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_SANDBOX_IAP === "true";
}

export function decodeJwtUnverified<T extends Record<string, unknown>>(jwt: string): {
  header: Record<string, unknown>;
  payload: T;
  signingInput: string;
  signature: Buffer;
} | null {
  const parts = jwt.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
  try {
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as Record<string, unknown>;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as T;
    const signature = Buffer.from(parts[2], "base64url");
    return { header, payload, signingInput: `${parts[0]}.${parts[1]}`, signature };
  } catch {
    return null;
  }
}

/**
 * Verifies an Apple StoreKit 2 JWS `signedTransactionInfo` or `signedPayload` via its embedded x5c certificate chain
 * (`leaf` -> `intermediate`) + ES256 signature verification, and checks bundle ID (`in.justshadi.app`).
 */
export function verifyAppleJwsChain<T extends Record<string, unknown>>(
  jws: string,
  expectedBundleId = process.env.APPLE_BUNDLE_ID || "in.justshadi.app"
): { ok: true; payload: T } | { ok: false; error: string } {
  const parsed = decodeJwtUnverified<T>(jws);
  if (!parsed) return { ok: false, error: "Malformed Apple JWS token." };
  const x5c = Array.isArray(parsed.header.x5c) ? (parsed.header.x5c as unknown[]) : [];
  if (parsed.header.alg !== "ES256" || x5c.length < 2 || !x5c.every((c) => typeof c === "string")) {
    return { ok: false, error: "Apple JWS requires ES256 and x5c certificate chain." };
  }

  try {
    const certs = (x5c as string[]).map((b64) => {
      const der = Buffer.from(b64, "base64");
      return new crypto.X509Certificate(der);
    });
    for (let i = 0; i < certs.length - 1; i++) {
      if (!certs[i]!.verify(certs[i + 1]!.publicKey)) {
        return { ok: false, error: "Apple x5c certificate chain verification failed." };
      }
    }
    const leaf = certs[0]!;
    const root = certs[certs.length - 1]!;
    // Pin expected Apple Root CA CN/O metadata & optional SHA-256 fingerprint if configured.
    if (!root.subject.includes("Apple")) {
      return { ok: false, error: "Untrusted root certificate issuer." };
    }
    const pinnedRootSha = process.env.APPLE_ROOT_CA_SHA256?.trim().toLowerCase();
    if (pinnedRootSha) {
      const actualSha = root.fingerprint256.replace(/:/g, "").toLowerCase();
      if (!timingSafeHexEqual(pinnedRootSha, actualSha)) {
        return { ok: false, error: "Apple Root CA pin mismatch." };
      }
    }

    const okSig = crypto.verify(
      "sha256",
      Buffer.from(parsed.signingInput, "utf8"),
      { key: leaf.publicKey, dsaEncoding: "ieee-p1363" },
      parsed.signature
    );
    if (!okSig) {
      return { ok: false, error: "Apple JWS signature mismatch." };
    }

    const payload = parsed.payload as Record<string, unknown>;
    const bundle = (payload.bundleId as string | undefined) || ((payload.data as Record<string, unknown> | undefined)?.bundleId as string | undefined);
    if (bundle && bundle !== expectedBundleId) {
      return { ok: false, error: "Apple JWS bundleId mismatch." };
    }
    return { ok: true, payload: parsed.payload };
  } catch {
    return { ok: false, error: "Invalid Apple JWS certificate chain." };
  }
}

export interface VerifiedPurchaseResult {
  paymentReference: string;
  originalRef: string;
  productId: string;
  endsAt: Date | null;
}

export async function verifyAppleStorePurchase(args: {
  productId: string;
  transactionId?: string;
  signedTransactionInfo?: string;
}): Promise<{ ok: true; data: VerifiedPurchaseResult } | { ok: false; error: string }> {
  const sku = resolveMobileSku(args.productId);
  if (!sku) return { ok: false, error: "Unknown membership product ID." };

  if (args.signedTransactionInfo) {
    const verified = verifyAppleJwsChain<{
      bundleId?: string;
      productId?: string;
      transactionId?: string;
      originalTransactionId?: string;
      expiresDate?: number;
      revocationDate?: number;
      environment?: string;
    }>(args.signedTransactionInfo);
    if (!verified.ok) return verified;

    const p = verified.payload;
    if (p.revocationDate) return { ok: false, error: "This App Store purchase was refunded or revoked." };
    if (p.productId && p.productId !== args.productId) {
      return { ok: false, error: "Apple receipt product ID does not match request." };
    }
    if (process.env.NODE_ENV === "production" && p.environment === "Xcode") {
      return { ok: false, error: "Xcode StoreKit test transactions are not accepted in production." };
    }
    const txId = String(p.transactionId || args.transactionId || "").trim();
    if (!txId) return { ok: false, error: "Missing Apple transaction ID." };
    return {
      ok: true,
      data: {
        paymentReference: `ios:${(p.originalTransactionId || txId).slice(0, 70)}:${txId.slice(0, 32)}`,
        originalRef: `ios:${(p.originalTransactionId || txId).slice(0, 70)}`,
        productId: p.productId || args.productId,
        endsAt: typeof p.expiresDate === "number" && Number.isFinite(p.expiresDate) ? new Date(p.expiresDate) : null,
      },
    };
  }

  if (sandboxIapAllowed() && args.transactionId) {
    const txId = args.transactionId.trim().slice(0, 80);
    return {
      ok: true,
      data: {
        paymentReference: `ios:sandbox:${txId}`,
        originalRef: `ios:sandbox:${txId}`,
        productId: args.productId,
        endsAt: null,
      },
    };
  }

  return { ok: false, error: "Apple StoreKit 2 signedTransactionInfo is required." };
}

async function getGooglePlayAccessToken(saJson: string): Promise<string> {
  const sa = JSON.parse(saJson) as { client_email?: string; private_key?: string; token_uri?: string };
  if (!sa.client_email || !sa.private_key) throw new Error("Incomplete Google Play service account JSON");
  const now = Math.floor(Date.now() / 1000);
  const headerB64 = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claimsB64 = Buffer.from(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/androidpublisher",
      aud: sa.token_uri || "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 300,
    })
  ).toString("base64url");
  const signingInput = `${headerB64}.${claimsB64}`;
  const sig = crypto.sign("RSA-SHA256", Buffer.from(signingInput), sa.private_key).toString("base64url");
  const assertion = `${signingInput}.${sig}`;

  const tokenRes = await fetch(sa.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }).toString(),
    signal: AbortSignal.timeout(5000),
  });
  if (!tokenRes.ok) throw new Error("Google OAuth token exchange failed");
  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) throw new Error("Google OAuth access_token missing");
  return tokenJson.access_token;
}

export async function verifyGooglePlayPurchase(args: {
  productId: string;
  purchaseToken: string;
  packageName?: string;
}): Promise<{ ok: true; data: VerifiedPurchaseResult } | { ok: false; error: string }> {
  const sku = resolveMobileSku(args.productId);
  if (!sku) return { ok: false, error: "Unknown membership product ID." };

  const token = args.purchaseToken.trim();
  if (!token || token.length < 12) return { ok: false, error: "Valid Google Play purchaseToken required." };
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex").slice(0, 48);

  const saJson = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?.trim();
  if (!saJson) {
    if (sandboxIapAllowed()) {
      return {
        ok: true,
        data: {
          paymentReference: `gp:sandbox:${tokenHash}`,
          originalRef: `gp:sandbox:${tokenHash}`,
          productId: args.productId,
          endsAt: null,
        },
      };
    }
    return { ok: false, error: "Google Play billing verification is not configured on the server." };
  }

  try {
    const pkg = (args.packageName || process.env.GOOGLE_PLAY_PACKAGE_NAME || "in.justshadi.app").trim();
    const accessToken = await getGooglePlayAccessToken(saJson);
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return { ok: false, error: "Google Play purchase could not be verified with Play Store." };
    }
    const sub = (await res.json()) as {
      subscriptionState?: string;
      latestOrderId?: string;
      acknowledgementState?: string;
      lineItems?: { productId?: string; expiryTime?: string }[];
    };

    const allowedStates = new Set(["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD"]);
    if (!sub.subscriptionState || !allowedStates.has(sub.subscriptionState)) {
      return { ok: false, error: "Google Play subscription is not active." };
    }
    const lineItem = sub.lineItems?.[0];
    if (lineItem?.productId && lineItem.productId !== args.productId) {
      return { ok: false, error: "Google Play product ID does not match request." };
    }

    if (sub.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
      const ackUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/subscriptions/${encodeURIComponent(args.productId)}/tokens/${encodeURIComponent(token)}:acknowledge`;
      await fetch(ackUrl, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({}),
        signal: AbortSignal.timeout(4000),
      }).catch(() => {});
    }

    const orderSuffix = (sub.latestOrderId || tokenHash).slice(0, 40);
    return {
      ok: true,
      data: {
        paymentReference: `gp:${tokenHash}:${orderSuffix}`,
        originalRef: `gp:${tokenHash}`,
        productId: lineItem?.productId || args.productId,
        endsAt: lineItem?.expiryTime ? new Date(lineItem.expiryTime) : null,
      },
    };
  } catch {
    return { ok: false, error: "Google Play verification request failed. Please retry." };
  }
}
