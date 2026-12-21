// app/services/checkoutCopy.ts
//
// The words for a program whose payment is open, and for one whose payment
// just went through (P5, founder 2026-12-20). Pure, with no store SDK behind
// it, so any card can import it. The rules that pick a state live in
// purchaseSettlement.ts.

/** The heading when the server lists the payment as another account's. */
export const OTHER_ACCOUNT_TITLE = "Paid on your other account";

export type CheckoutOpenKind =
  /** A payment for it may still complete. No buy line. */
  | "pending"
  /** The server lists this attempt as paid on another Speechworks account. */
  | "other_account";

/** The card's line for a program whose payment is open (founder, N14). */
export function checkoutOpenLine(kind: CheckoutOpenKind, title: string): string {
  return kind === "other_account"
    ? OTHER_ACCOUNT_TITLE
    : `Your payment for ${title} is still with the store. Day 1 opens when it is done.`;
}

/**
 * The Home card's line for the same wait (founder, F1, 2026-12-21). The card
 * title right above names the program, so the line leaves it out and always
 * fits the card's 3 lines.
 */
export function checkoutOpenShortLine(kind: CheckoutOpenKind): string {
  return kind === "other_account"
    ? OTHER_ACCOUNT_TITLE
    : "Your payment is still with the store. Day 1 opens when it is done.";
}

/** The Home card once that payment went through (founder, N07). */
export function boughtTitle(title: string): string {
  return `${title} is yours.`;
}

/** "Day 1: <title>." The full stop is added only when the title has none. */
export function dayOneLine(dayTitle: string): string {
  const t = dayTitle.trim();
  return /[.!?]$/.test(t) ? `Day 1: ${t}` : `Day 1: ${t}.`;
}

export const START_DAY_ONE_LABEL = "Start day 1";
