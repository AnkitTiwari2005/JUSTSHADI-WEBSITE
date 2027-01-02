/**
 * Route policy: the single, machine-checked source of truth for "who may call what".
 *
 * Every `route.ts` under src/app MUST be listed here. The test then verifies, from the actual source, that each
 * route enforces what the manifest claims. Adding an endpoint without classifying it — or loosening a guard — fails CI.
 *
 * Access classes (roles in brackets are the only ones the server accepts):
 *   public     – no session needed (must be rate limited if it mutates state, unless it verifies a signature)
 *   member     – any valid session: MEMBER, or PARENT_DELEGATE acting for a primary within granted permissions
 *   staff      – SUPER_ADMIN | RM | MODERATOR
 *   billing    – SUPER_ADMIN | RM
 *   admin      – SUPER_ADMIN only
 *   secret     – machine-to-machine, authenticated by a shared secret / HMAC signature
 */
type Access = "public" | "member" | "staff" | "billing" | "admin" | "secret";
type Policy = { access: Access; note?: string };

export const ROUTE_POLICY: Record<string, Policy> = {
  "/.well-known/ai-plugin.json": { access: "public" },
  "/llms.txt": { access: "public" },
  "/llms-full.txt": { access: "public" },
  "/openapi.json": { access: "public" },
  "/api/health": { access: "public", note: "liveness only; leaks no configuration" },

  "/api/auth/register": { access: "public" },
  "/api/auth/login": { access: "public" },
  "/api/auth/logout": { access: "public", note: "idempotent; clears cookies even without a session" },
  "/api/auth/session": { access: "public", note: "returns {user:null} for guests" },
  "/api/auth/otp/send": { access: "public" },
  "/api/auth/otp/verify": { access: "public" },
  "/api/auth/forgot-password": { access: "public" },
  "/api/auth/activate": { access: "public", note: "single-use activation token" },
  "/api/auth/demo-login": { access: "public", note: "hard-disabled unless the staging-demo gate is on" },
  "/api/admin/auth/login": { access: "public", note: "staff-only credential login; rejects non-staff accounts" },
  "/api/admin/auth/otp/send": { access: "public", note: "staff-only OTP dispatch; never exposes otpPreviewCode" },
  "/api/admin/auth/otp/verify": { access: "public", note: "staff-only OTP verify; purpose=admin_login" },
  "/api/lead": { access: "public" },
  "/api/careers/apply": { access: "public" },
  "/api/kundli": { access: "public", note: "pair-with-member mode additionally needs a verified session" },
  "/api/mobile/pdf": { access: "public", note: "rate-limited stateless Patrika, Biodata & Budget print HTML generator for mobile" },
  "/api/profiles": { access: "public", note: "guests get compact teaser cards only" },
  "/api/public/cms": { access: "public", note: "read-only published stories, FAQs, jobs, services, blog & directories" },
  "/api/public/showcase-video": { access: "public", note: "read-only compressed homepage showcase video & poster streaming with HTTP Range support" },
  "/api/consultations/book": { access: "public", note: "guest booking allowed; payment verified by Razorpay signature" },

  "/api/profiles/[id]": { access: "member" },
  "/api/profile/me": { access: "member" },
  "/api/profile/preferences": { access: "member" },
  "/api/profile/stage": { access: "member" },
  "/api/profile/match-dna": { access: "member" },
  "/api/profile/export": { access: "member", note: "account holder only (delegates refused)" },
  "/api/profile/views": { access: "member" },
  "/api/app/interests": { access: "member" },
  "/api/app/chat": { access: "member" },
  "/api/app/family": { access: "member" },
  "/api/app/family-reviews": { access: "member" },
  "/api/app/boost": { access: "member" },
  "/api/app/photo-access": { access: "member" },
  "/api/app/safety": { access: "member" },
  "/api/app/shortlist": { access: "member" },
  "/api/app/swipe": { access: "member" },
  "/api/app/swipe/undo": { access: "member" },
  "/api/kundli/saved": { access: "member" },
  "/api/media/upload": { access: "member" },
  "/api/media/[id]": { access: "member", note: "owner, approved-viewer rules, or staff for ID documents" },
  "/api/mobile/push-token": { access: "member" },
  "/api/mobile/iap/verify": { access: "member", note: "App Store / Google Play receipt verification for account holder" },
  "/api/billing/create-order": { access: "member" },
  "/api/billing/verify": { access: "member" },
  "/api/billing/status": { access: "public", note: "plans are public; subscription/invoices only appear with a session" },
  "/api/billing/invoice/[id]": { access: "member", note: "owner, or billing staff" },

  "/api/studio/overview": { access: "staff" },
  "/api/studio/audit": { access: "admin", note: "full audit trail viewer + CSV export (Super Admin only)" },
  "/api/studio/moderation": { access: "staff", note: "identity verification actions are billing+" },
  "/api/studio/safety": { access: "staff", note: "suspend is hierarchy-checked; purge is admin only" },
  "/api/studio/billing": { access: "staff", note: "GET billing+; manual_activate billing+ (RM capped); pricing admin only" },
  "/api/studio/cms": { access: "staff", note: "GET staff; POST billing+; destructive/publishing admin only" },
  "/api/studio/showcase-video": { access: "admin", note: "Super Admin homepage showcase video upload & reset" },
  "/api/studio/leads": { access: "billing" },
  "/api/studio/import": { access: "billing" },
  "/api/studio/intake-queue": { access: "billing", note: "RM & Super Admin biodata queue; 2nd-check toggle & delete admin only" },
  "/api/studio/pdf-preview": { access: "staff", note: "staff-only server PDF-to-JPEG preview renderer for older browsers" },
  "/api/studio/members": { access: "staff", note: "paginated directory for all staff; edits RM+" },
  "/api/studio/members/[id]": { access: "staff", note: "GOVT_ID & activation gated to RM+; DELETE is Super Admin only; hierarchy enforced" },
  "/api/studio/consultations": { access: "billing", note: "Pandit bookings & saved charts desk for billing/RM+" },
  "/api/studio/team": { access: "admin", note: "SUPER_ADMIN staff roster, invite & revocation desk" },

  "/api/webhooks/razorpay": { access: "secret", note: "HMAC-SHA256 signature + event-id idempotency" },
  "/api/webhooks/app-store": { access: "secret", note: "Apple JWS x5c / shared secret + notificationUUID idempotency" },
  "/api/webhooks/play-billing": { access: "secret", note: "Google Play RTDN bearer secret + messageId idempotency" },
  "/api/cron/maintenance": { access: "secret", note: "Bearer CRON_SECRET, fails closed" },
};
