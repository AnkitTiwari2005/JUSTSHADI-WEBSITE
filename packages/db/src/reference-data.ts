import type { PgDatabase } from "drizzle-orm/pg-core";
import { MEMBERSHIP_PLANS } from "@justshadi/shared";
import * as schema from "./schema.ts";

type AnyDb = PgDatabase<any, typeof schema>;

/**
 * Rows the application cannot run without (membership plans — `subscriptions.plan_code` is a foreign key to them —
 * and the single platform_settings row). Idempotent and production-safe: never overwrites edited prices/settings,
 * creates no users and no demo content. Run on every deploy (`npm run db:bootstrap`) and also called lazily by
 * registration, so a freshly provisioned database cannot turn sign-up into HTTP 500.
 */
export async function ensureReferenceData(db: AnyDb): Promise<void> {
  await db.insert(schema.platformSettings).values({ id: 1, pricingMode: "FREE_PROMO", announcementText: "Blue-Shield verified profiles · Free registration in 45 seconds" }).onConflictDoNothing();
  for (const plan of MEMBERSHIP_PLANS) {
    await db
      .insert(schema.membershipPlans)
      .values({
        code: plan.code,
        name: plan.name,
        monthlyInr: plan.monthlyInr,
        annualInr: plan.annualInr,
        dailyViewLimit: plan.dailyViewLimit,
        monthlyInterestLimit: plan.monthlyInterestLimit,
        monthlyBoosts: plan.monthlyBoosts,
        features: [...plan.features],
      })
      .onConflictDoNothing();
  }
}
