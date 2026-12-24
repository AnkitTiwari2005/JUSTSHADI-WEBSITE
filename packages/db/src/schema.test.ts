import test from "node:test";
import assert from "node:assert/strict";
import { getTableName } from "drizzle-orm";
import * as schema from "./schema.ts";

test("Database schema exports all core tables cleanly", () => {
  const expected = [
    schema.users,
    schema.familyDelegates,
    schema.profiles,
    schema.partnerPreferences,
    schema.profileMedia,
    schema.profilePrompts,
    schema.swipes,
    schema.interests,
    schema.shortlists,
    schema.chatThreads,
    schema.chatMessages,
    schema.savedKundlis,
    schema.membershipPlans,
    schema.subscriptions,
    schema.gstInvoices,
    schema.crmLeads,
    schema.cmsSeoDirectories,
    schema.webhookEvents,
    schema.invoiceCounters,
    schema.consultationBookings,
    schema.memberNotes,
    schema.biodataIntakeItems,
      schema.interestSends,
  ];
  for (const tbl of expected) {
    assert.ok(getTableName(tbl).length > 0);
  }
});
