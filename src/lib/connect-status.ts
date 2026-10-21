// Source of truth for the account-connection feature.
//
// PocketTrack currently has NO bank/financial-data provider integration:
// no aggregator SDK (Plaid, Teller, TrueLayer, Yodlee, Finvu, Setu, …) is
// installed, no provider credentials exist in the environment, and there is
// no database table for connections. This module encodes that reality so the
// UI and tests can never drift into showing fake connected accounts.

export type IconName =
  | "plus"
  | "bag"
  | "download"
  | "sliders"
  | "wallet"
  | "lock"
  | "receipt";

export type ConnectProvider = {
  id: string;
  name: string;
  region: string;
  /** What data the provider would let us read, in its own consent model. */
  permissions: string[];
};

/**
 * Providers PocketTrack can actually connect to today. Empty on purpose:
 * adding a real integration requires an installed SDK, issued API
 * credentials, and an approved consent flow — none of which exist yet.
 */
export const CONNECTABLE_PROVIDERS: readonly ConnectProvider[] = [];

export type ConnectionStatus = {
  /** True only when a real, credentialed provider integration is installed. */
  hasIntegration: boolean;
  providerCount: number;
  connectedCount: number;
  availableCount: number;
  /** "no-provider-available" is the only honest status right now. */
  status: "no-provider-available" | "providers-available";
};

export function getConnectionStatus(): ConnectionStatus {
  const providerCount = CONNECTABLE_PROVIDERS.length;
  return {
    hasIntegration: false,
    providerCount,
    connectedCount: 0,
    availableCount: 0,
    status: providerCount === 0 ? "no-provider-available" : "providers-available",
  };
}

export function connectionHeadline(status: ConnectionStatus): string {
  if (status.status === "no-provider-available") {
    return "No bank connection is available yet";
  }
  if (status.availableCount === 0) {
    return "All available providers are connected";
  }
  return "Connect a provider";
}

/** Data PocketTrack will never ask for, in any flow, now or later. */
export const NEVER_COLLECTED: readonly string[] = [
  "Bank or internet-banking passwords",
  "UPI PINs",
  "One-time passwords (OTPs)",
  "Card PINs",
  "Debit or credit card numbers",
];

export type NextStep = {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: IconName;
};

/**
 * Everything a user can do today without a bank connection. These all point
 * at features that already work in PocketTrack.
 */
export const NEXT_STEPS: readonly NextStep[] = [
  {
    id: "add-manually",
    title: "Add transactions manually",
    description:
      "Record income and expenses on the Transactions page — it takes a few seconds and works fully offline of any bank.",
    href: "/transactions",
    icon: "plus",
  },
  {
    id: "expense-sheet",
    title: "Track an outing with Expense Sheet",
    description:
      "Log what you spend on a night out or trip and export a PDF summary — no bank feed required.",
    href: "/todays-expense",
    icon: "bag",
  },
  {
    id: "restore-backup",
    title: "Restore a PocketTrack backup",
    description:
      "If you exported a backup before, Settings can import it back and merge those transactions into your account.",
    href: "/settings",
    icon: "download",
  },
];
