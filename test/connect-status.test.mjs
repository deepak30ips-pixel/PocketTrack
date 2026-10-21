import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CONNECTABLE_PROVIDERS,
  NEVER_COLLECTED,
  NEXT_STEPS,
  connectionHeadline,
  getConnectionStatus,
} from "../src/lib/connect-status.ts";

const KNOWN_ROUTES = [
  "/",
  "/transactions",
  "/todays-expense",
  "/budgets",
  "/analytics",
  "/settings",
  "/connect",
  "/login",
  "/signup",
];

test("no provider is invented: the connectable list is empty", () => {
  assert.deepEqual(CONNECTABLE_PROVIDERS, []);
});

test("getConnectionStatus reports an honest, unconnected state", () => {
  const status = getConnectionStatus();
  assert.equal(status.hasIntegration, false);
  assert.equal(status.providerCount, 0);
  assert.equal(status.connectedCount, 0);
  assert.equal(status.availableCount, 0);
  assert.equal(status.status, "no-provider-available");
});

test("connectionHeadline never claims accounts are connected", () => {
  const headline = connectionHeadline(getConnectionStatus());
  assert.equal(headline, "No bank connection is available yet");
  assert.doesNotMatch(headline, /connected to \w+/i);
});

test("connectionHeadline covers the future providers-available states", () => {
  assert.equal(
    connectionHeadline({
      hasIntegration: true,
      providerCount: 2,
      connectedCount: 2,
      availableCount: 0,
      status: "providers-available",
    }),
    "All available providers are connected",
  );
  assert.equal(
    connectionHeadline({
      hasIntegration: true,
      providerCount: 2,
      connectedCount: 1,
      availableCount: 1,
      status: "providers-available",
    }),
    "Connect a provider",
  );
});

test("credentials are never collected, including UPI PIN and OTPs", () => {
  for (const item of [
    "Bank or internet-banking passwords",
    "UPI PINs",
    "One-time passwords (OTPs)",
    "Card PINs",
  ]) {
    assert.ok(
      NEVER_COLLECTED.includes(item),
      `expected NEVER_COLLECTED to include "${item}"`,
    );
  }
});

test("next steps link only to routes that exist in the app", () => {
  assert.ok(NEXT_STEPS.length >= 3);
  for (const step of NEXT_STEPS) {
    assert.ok(
      KNOWN_ROUTES.includes(step.href),
      `unexpected href "${step.href}" for "${step.id}"`,
    );
    assert.ok(step.title.length > 0);
    assert.ok(step.description.length > 0);
  }
});
