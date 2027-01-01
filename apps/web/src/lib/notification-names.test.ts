import test from "node:test";
import assert from "node:assert/strict";
import { publicName } from "@justshadi/shared";

// The pure rewrite is exercised against the titles the routes used to store.
const { maskActorInTitle } = await import("./notification-names.ts");

test("old notification titles lose the full first name", () => {
  assert.equal(maskActorInTitle("Ankit viewed your profile", "Ankit", "Tiwari"), "A. Tiwari viewed your profile");
  assert.equal(maskActorInTitle("New message from Ankit", "Ankit", "Tiwari"), "New message from A. Tiwari");
});

test("new titles and unrelated titles are left alone", () => {
  const shown = publicName("Ankit", "Tiwari");
  assert.equal(maskActorInTitle(`${shown} viewed your profile`, "Ankit", "Tiwari"), `${shown} viewed your profile`);
  assert.equal(maskActorInTitle("GOLD Membership Activated", "Ankit", "Tiwari"), "GOLD Membership Activated");
});
