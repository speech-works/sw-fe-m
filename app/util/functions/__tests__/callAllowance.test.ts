import { callBadge } from "../callAllowance";
import type { Wallet } from "../../../api/users";

/** The pill makes a promise the next screen has to keep: a call is waiting. */

const wallet = (w: Partial<Wallet>): Wallet => ({
  balance: 0,
  entitlements: [],
  founderCohort: false,
  ...w,
});

describe("callBadge", () => {
  it.each([
    ["the wallet has not loaded", null, null],
    ["an older server without the free-call answer", wallet({}), null],
    ["nothing is waiting", wallet({ freeCallAvailable: false }), null],
    ["the Weekly Call is open", wallet({ freeCallAvailable: true }), "1 CALL"],
    ["one credit", wallet({ balance: 1, freeCallAvailable: false }), "1 CALL"],
    ["credits and an open Weekly Call are added", wallet({ balance: 3, freeCallAvailable: true }), "4 CALLS"],
  ])("%s", (_name, w, badge) => {
    expect(callBadge(w)).toBe(badge);
  });
});
