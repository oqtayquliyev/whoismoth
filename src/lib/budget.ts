// Budget rules for a table. Pure functions, safe to import from client components.
//
// The client picks ONE budget (what they pay, platform fee included) from fixed price tiers or a custom
// amount of at least $25. Each tier is its own Gumroad product, so the amount on Gumroad is fixed and
// nobody has to type a number. Custom amounts go through one pay-what-you-want Gumroad product whose
// minimum is $25. Big budgets are paid as a deposit first and the balance once the work is done.

export const MIN_BUDGET_CENTS = 2500;
export const MIN_SEATS = 3;
export const DEFAULT_MAX_SEATS = 5;
/** The admin can raise the per-table seat limit up to this. */
export const HARD_MAX_SEATS = 12;
/** Amounts shown as buttons when the admin has not set up tiers yet. */
export const DEFAULT_PRESETS = [2500, 5000, 10000, 15000, 25000, 50000];

export interface Tier {
  cents: number;
  /** Gumroad product page for exactly this amount, e.g. https://you.gumroad.com/l/table-50 */
  url: string;
  /** Gumroad product id (Product → Advanced → product ID), used to confirm each sale. */
  productId: string;
}

export interface PricingRules {
  tiers: Tier[];
  /** Pay-what-you-want product (minimum $25 on Gumroad) for any other amount, deposits and balances. */
  custom: { url: string; productId: string } | null;
  /** Budgets above this are paid as a deposit plus a balance. 0 turns deposits off. */
  depositAboveCents: number;
  depositPercent: number;
  maxSeats: number;
  feePercent: number;
  /** Orders started by an admin accept Gumroad test purchases (buying your own product). */
  adminTestPurchases: boolean;
}

export const DEFAULT_RULES: PricingRules = {
  tiers: [],
  custom: null,
  depositAboveCents: 25000,
  depositPercent: 20,
  maxSeats: DEFAULT_MAX_SEATS,
  feePercent: 10,
  adminTestPurchases: true,
};

export function presetAmounts(rules: Pick<PricingRules, 'tiers'>): number[] {
  const t = [...new Set(rules.tiers.map((x) => x.cents))].filter((c) => c >= MIN_BUDGET_CENTS).sort((a, b) => a - b);
  return t.length ? t : DEFAULT_PRESETS;
}

/** The fee is inside the budget: a $50 budget is $45 for the team and $5 for the platform (at 10%). */
export function splitBudget(budgetCents: number, feePercent: number): { feeCents: number; poolCents: number } {
  const feeCents = Math.round((budgetCents * feePercent) / 100);
  return { feeCents, poolCents: budgetCents - feeCents };
}

/** An even split of the pool across n seats, in whole dollars where possible; leftovers go to the earliest seats. */
export function evenSplit(poolCents: number, n: number): number[] {
  if (n <= 0) return [];
  const dollars = Math.floor(poolCents / 100);
  const base = Math.floor(dollars / n);
  let extraDollars = dollars - base * n;
  const cents = poolCents - dollars * 100;
  return Array.from({ length: n }, (_, i) => {
    let v = base * 100;
    if (extraDollars > 0) {
      v += 100;
      extraDollars--;
    }
    if (i === 0) v += cents;
    return v;
  });
}

/** The deposit for a budget, or 0 when the whole budget is paid up front. Prefers an amount that has its own fixed-price tier. */
export function depositFor(budgetCents: number, rules: Pick<PricingRules, 'depositAboveCents' | 'depositPercent' | 'tiers' | 'custom'>): number {
  if (!rules.depositAboveCents || budgetCents <= rules.depositAboveCents) return 0;
  const target = Math.max(MIN_BUDGET_CENTS, Math.round((budgetCents * rules.depositPercent) / 100 / 100) * 100);
  const near = rules.tiers
    .map((t) => t.cents)
    .filter((c) => c >= MIN_BUDGET_CENTS && c < budgetCents && c >= target * 0.5 && c <= target * 1.5)
    .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0];
  if (near) return near;
  return Math.min(target, budgetCents - MIN_BUDGET_CENTS);
}

/** How much of the reward pool the money received so far covers (the fee is taken proportionally). */
export function coveredRewards(paidCents: number, budgetCents: number, poolCents: number): number {
  if (budgetCents <= 0) return 0;
  return Math.floor((Math.min(paidCents, budgetCents) * poolCents) / budgetCents);
}

export function balanceDue(budgetCents: number, paidCents: number): number {
  return Math.max(0, budgetCents - paidCents);
}

/** Which Gumroad product takes a payment of this amount: its own fixed tier first, otherwise the custom (pay-what-you-want) one. */
export function checkoutFor(amountCents: number, rules: Pick<PricingRules, 'tiers' | 'custom'>): { url: string; productId: string; fixed: boolean } | null {
  const tier = rules.tiers.find((t) => t.cents === amountCents && t.url && t.productId);
  if (tier) return { url: tier.url, productId: tier.productId, fixed: true };
  if (rules.custom && amountCents >= MIN_BUDGET_CENTS) return { url: rules.custom.url, productId: rules.custom.productId, fixed: false };
  return null;
}

export function usd(cents: number): string {
  const v = cents / 100;
  return `$${Number.isInteger(v) ? v.toLocaleString('en-US') : v.toFixed(2)}`;
}
