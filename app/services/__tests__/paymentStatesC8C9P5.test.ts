/**
 * ===========================================================================
 * PAYMENT STATES, FOUNDER PICKS OF 2026-12-20 (findings5.json: C8, C9, C11, P5)
 * ---------------------------------------------------------------------------
 *  C8  An unclear or store-pending payment locked Buy for up to 7 days. Now
 *      it goes through the "certain no payment" check once it is safe to ask.
 *  C9  A store problem or a store timeout from the purchase call said "not
 *      charged". Both can follow a real charge, so both now wait.
 *  C11 On Android, the "earlier purchase" note said "Your last purchase has
 *      finished" while a payment of the same tier was still pending.
 *  P5  Home and the Programs shelf could offer a program whose payment was
 *      still open. One shared answer now decides it for every surface.
 *
 * No real store, server or network: the SDK and the api layer are mocks.
 * ===========================================================================
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockGetProducts = jest.fn();
const mockPurchaseStoreProduct = jest.fn();
const mockGetAppUserID = jest.fn();
const mockRestore = jest.fn();
const mockGetCustomerInfo = jest.fn();
const mockInvalidate = jest.fn();

jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    getProducts: (...args: unknown[]) => mockGetProducts(...args),
    purchaseStoreProduct: (...args: unknown[]) => mockPurchaseStoreProduct(...args),
    getAppUserID: (...args: unknown[]) => mockGetAppUserID(...args),
    logIn: jest.fn(),
    addCustomerInfoUpdateListener: jest.fn(),
    restorePurchases: (...args: unknown[]) => mockRestore(...args),
    getCustomerInfo: (...args: unknown[]) => mockGetCustomerInfo(...args),
    invalidateCustomerInfoCache: (...args: unknown[]) => mockInvalidate(...args),
  },
  PRODUCT_CATEGORY: { NON_SUBSCRIPTION: "NON_SUBSCRIPTION", SUBSCRIPTION: "SUBSCRIPTION" },
  STORE_REPLACEMENT_MODE: { WITH_TIME_PRORATION: "WITH_TIME_PRORATION" },
  PURCHASES_ERROR_CODE: jest.requireActual(
    "@revenuecat/purchases-typescript-internal/dist/errors",
  ).PURCHASES_ERROR_CODE,
}));

jest.mock("../../constants/features", () => ({
  PAYMENTS_ENABLED: true,
  REVENUECAT_IOS_API_KEY: "ios_key",
  REVENUECAT_ANDROID_API_KEY: "android_key",
}));

const mockCreatePurchaseIntent = jest.fn();
const mockCancelPurchaseIntent = jest.fn();
const mockMarkPurchaseIntentPending = jest.fn();
jest.mock("../../api", () => ({
  createPurchaseIntent: (...args: unknown[]) => mockCreatePurchaseIntent(...args),
  cancelPurchaseIntent: (...args: unknown[]) => mockCancelPurchaseIntent(...args),
  markPurchaseIntentPending: (...args: unknown[]) => mockMarkPurchaseIntentPending(...args),
}));

jest.mock("../../stores/user", () => ({
  useUserStore: { getState: () => ({ user: { id: "user-1" } }) },
}));

import { Platform } from "react-native";
import { PURCHASES_ERROR_CODE } from "react-native-purchases";
import {
  purchaseCatalogItem,
  purchaseProductById,
  recheckChargedCheckout,
  storeCheckForCheckout,
  storeErrorMessage,
} from "../purchases";
import {
  CHECKOUT_HOLD_MS,
  PAYMENT_FAILED_NOTE,
  STORE_CLOCK_SLACK_MS,
  __resetPendingForTests,
  buyGateView,
  certainNoPaymentAfterCharge,
  chargeRecheckAt,
  checkoutOpenKind,
  checkoutStartedNow,
  classifyStoreError,
  clearTierHeld,
  earlierPaymentMayBePending,
  earlierPaymentWithStoreLine,
  freshStoreRead,
  justOwnedKeys,
  latestStorePurchaseOf,
  markJustOwned,
  markProgramPending,
  noteEarlierFinished,
  noteTierRefused,
  onCheckoutsChanged,
  programPending,
  resetSessionPaymentState,
  storePendingLapseMs,
  tierHeldSince,
  waitMessageCandidates,
  waitingForStoreLabel,
  type OpenCheckout,
} from "../purchaseSettlement";
import {
  boughtTitle,
  checkoutOpenLine,
  checkoutOpenShortLine,
  dayOneLine,
  START_DAY_ONE_LABEL,
} from "../checkoutCopy";
import {
  clearOpenCheckout,
  loadOpenCheckout,
  loadOpenCheckoutKinds,
  saveOpenCheckout,
  settleOwnedCheckouts,
} from "../openCheckout";

const C = PURCHASES_ERROR_CODE;
const storeError = (code: string) => Object.assign(new Error("sdk text"), { code });
const httpError = (status: number) =>
  Object.assign(new Error(`HTTP ${status}`), { response: { status } });

/** RevenueCat's customer info. `requestDate` is when its server answered. */
const info = (txs: unknown[], requestDate: string = new Date().toISOString()) => ({
  nonSubscriptionTransactions: txs,
  requestDate,
});
/** RevenueCat's cache: an answer from long before any check here. */
const CACHED = "2026-01-01T00:00:00.000Z";

const onPlatform = (os: "ios" | "android") => jest.replaceProperty(Platform, "OS", os);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const record = (over: Partial<OpenCheckout> = {}): OpenCheckout => ({
  ...checkoutStartedNow(
    { userId: "user-1", catalogKey: "panic", intentId: "intent-1", productId: "sw.tier.999" },
    Date.now() - 3 * DAY,
  ),
  ...over,
});

beforeEach(async () => {
  __resetPendingForTests();
  await AsyncStorage.clear();
  onPlatform("android");
  mockGetProducts.mockReset().mockResolvedValue([
    { identifier: "sw.tier.999", priceString: "₹999", price: 999, currencyCode: "INR" },
  ]);
  mockPurchaseStoreProduct.mockReset().mockResolvedValue(undefined);
  mockGetAppUserID.mockReset().mockResolvedValue("user-1");
  mockCreatePurchaseIntent
    .mockReset()
    .mockResolvedValue({ intentId: "intent-1", tierProductId: "sw.tier.999" });
  mockCancelPurchaseIntent.mockReset().mockResolvedValue(undefined);
  mockRestore.mockReset().mockResolvedValue(info([]));
  mockGetCustomerInfo.mockReset().mockResolvedValue(info([], CACHED));
  mockInvalidate.mockReset().mockResolvedValue(undefined);
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

// ── C9 ─────────────────────────────────────────────────────────────────────

describe("C9: a store problem or a store timeout never says 'not charged' after the sheet", () => {
  const codes = [C.STORE_PROBLEM_ERROR, C.PRODUCT_REQUEST_TIMED_OUT_ERROR];

  it.each(codes)("code %s from the purchase call: a program waits as unclear, no Buy", async (code) => {
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(code));
    expect(await purchaseCatalogItem("panic")).toEqual({ status: "pending", kind: "unclear" });
    // The checkout stays held and on disk as unclear: the page shows "We are
    // checking your payment" and no Buy, and nothing released the intent.
    expect((await loadOpenCheckout("user-1", "panic"))?.charge).toBe("unclear");
    expect(mockCancelPurchaseIntent).not.toHaveBeenCalled();
  });

  const product = (identifier: string) => ({
    identifier,
    priceString: "₹199",
    price: 199,
    currencyCode: "INR",
  });

  it.each(codes)("code %s: the credit top-up waits too", async (code) => {
    mockGetProducts.mockResolvedValueOnce([product("sw.credits.2")]);
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(code));
    expect(await purchaseProductById("sw.credits.2", { settleAfterCharge: true })).toEqual({
      status: "pending",
      kind: "unclear",
    });
  });

  it.each(codes)("code %s: a membership's error sheet gives the cautious line", async (code) => {
    mockGetProducts.mockResolvedValueOnce([product("sw.membership.monthly")]);
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(code));
    const out = await purchaseProductById("sw.membership.monthly");
    expect(out).toEqual({
      status: "error",
      message:
        "Something went wrong. If you were charged, tap Restore Purchases before you try again.",
    });
  });

  it.each(codes)("code %s before the sheet (the product lookup) still says nothing was charged", async (code) => {
    mockGetProducts.mockRejectedValueOnce(storeError(code));
    const out = await purchaseCatalogItem("panic");
    expect(out).toEqual({
      status: "error",
      message: "The payment did not go through, so you were not charged. Please try again.",
    });
    expect(mockPurchaseStoreProduct).not.toHaveBeenCalled();
    expect(classifyStoreError(code, "lookup")).toBe("retryable_before_charge");
  });

  it("the message itself depends on the phase", () => {
    for (const code of codes) {
      expect(storeErrorMessage(code, "purchase")).not.toMatch(/not charged/i);
      expect(storeErrorMessage(code)).toMatch(/not charged/i);
    }
  });
});

// ── C8: the rule ───────────────────────────────────────────────────────────

describe("C8: when an unclear or store-pending record may be checked", () => {
  it("unclear: once the checkout hold is over (17 minutes with slack)", () => {
    const r = record({ charge: "unclear" });
    expect(chargeRecheckAt(r, "android")).toBe(r.holdEndsAt);
    expect(r.holdEndsAt - r.startedAt).toBe(CHECKOUT_HOLD_MS + STORE_CLOCK_SLACK_MS);
  });

  it("store_pending: once the store can no longer complete it (iPhone 26 hours, Android 3 days)", () => {
    const r = record({ charge: "store_pending" });
    expect(storePendingLapseMs("ios")).toBe(26 * HOUR);
    expect(storePendingLapseMs("android")).toBe(3 * DAY);
    expect(chargeRecheckAt(r, "ios")).toBe(r.startedAt + 26 * HOUR);
    expect(chargeRecheckAt(r, "android")).toBe(r.startedAt + 3 * DAY);
  });

  it("after_charge, or no charge at all: never by this rule", () => {
    expect(chargeRecheckAt(record({ charge: "after_charge" }), "android")).toBeNull();
    expect(chargeRecheckAt(record({ charge: null }), "android")).toBeNull();
  });

  const evidence = (checkout: OpenCheckout, over: Record<string, unknown> = {}) => ({
    checkout,
    now: Date.now(),
    owned: false,
    intentReleased: true,
    storeSynced: true,
    storeHasPurchase: false,
    platformOS: "android",
    ...over,
  });

  it("is certain only when every signal agrees", () => {
    const r = record({ charge: "unclear" });
    expect(certainNoPaymentAfterCharge(evidence(r))).toBe(true);
    expect(certainNoPaymentAfterCharge(evidence(r, { owned: true }))).toBe(false);
    expect(certainNoPaymentAfterCharge(evidence(r, { intentReleased: false }))).toBe(false);
    expect(certainNoPaymentAfterCharge(evidence(r, { storeSynced: false }))).toBe(false);
    expect(certainNoPaymentAfterCharge(evidence(r, { storeHasPurchase: true }))).toBe(false);
    expect(certainNoPaymentAfterCharge(evidence(r, { now: r.holdEndsAt - 1 }))).toBe(false);
  });

  it("never for a payment the store said it took", () => {
    expect(certainNoPaymentAfterCharge(evidence(record({ charge: "after_charge" })))).toBe(false);
  });

  it("never for a store-pending payment that can still complete", () => {
    const r = record({ charge: "store_pending", startedAt: Date.now() - 2 * DAY });
    expect(certainNoPaymentAfterCharge(evidence(r))).toBe(false);
    expect(certainNoPaymentAfterCharge(evidence(r, { platformOS: "ios" }))).toBe(true);
  });
});

describe("C8: a fresh store read, never RevenueCat's cache", () => {
  const askedAt = Date.parse("2026-12-20T10:00:00.000Z");

  it("is fresh when newer than the cache read just before, whatever the phone's clock says", () => {
    expect(
      freshStoreRead("2026-12-20T09:30:00.000Z", { askedAt, before: "2026-12-20T09:00:00.000Z" }),
    ).toBe(true);
  });

  it("is fresh with no cache to compare when it is not older than the ask, less the slack", () => {
    expect(freshStoreRead("2026-12-20T09:59:00.000Z", { askedAt, before: null })).toBe(true);
    expect(freshStoreRead("2026-12-20T09:50:00.000Z", { askedAt, before: null })).toBe(false);
  });

  it("is not fresh when it is the same answer as the cache, or unreadable", () => {
    const same = "2026-12-20T09:00:00.000Z";
    expect(freshStoreRead(same, { askedAt, before: same })).toBe(false);
    // Same as the cache, even when that cache is close to the ask by our clock.
    const near = "2026-12-20T09:59:00.000Z";
    expect(freshStoreRead(near, { askedAt, before: near })).toBe(false);
    expect(freshStoreRead("2026-12-20T09:58:00.000Z", { askedAt, before: near })).toBe(false);
    expect(freshStoreRead(undefined, { askedAt, before: null })).toBe(false);
    expect(freshStoreRead("not a date", { askedAt, before: null })).toBe(false);
  });

  it("iPhone: drops the cache first, so the read goes to the network", async () => {
    onPlatform("ios");
    mockGetCustomerInfo
      .mockResolvedValueOnce(info([], CACHED))
      .mockResolvedValueOnce(info([]));
    expect(await storeCheckForCheckout(record())).toEqual({ synced: true, hasPurchase: false });
    expect(mockInvalidate).toHaveBeenCalledTimes(1);
  });

  it("a cached answer is not a sync, on either store", async () => {
    onPlatform("ios");
    mockGetCustomerInfo.mockResolvedValue(info([], CACHED));
    expect(await storeCheckForCheckout(record())).toEqual({ synced: false, hasPurchase: true });
    onPlatform("android");
    mockRestore.mockResolvedValueOnce(info([], CACHED));
    expect(await storeCheckForCheckout(record())).toEqual({ synced: false, hasPurchase: true });
  });
});

// ── C8: the four states, end to end ───────────────────────────────────────

describe("C8: one round of the check (recheckChargedCheckout)", () => {
  const waiting = async () => "waiting" as const;

  async function unclearRecordFromANetworkDrop(): Promise<OpenCheckout> {
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(C.NETWORK_ERROR));
    expect(await purchaseCatalogItem("panic")).toEqual({ status: "pending", kind: "unclear" });
    markProgramPending("panic", "unclear");
    const saved = await loadOpenCheckout("user-1", "panic");
    expect(saved?.charge).toBe("unclear");
    return saved as OpenCheckout;
  }

  it("unclear, then the store says nothing: Buy comes back, once", async () => {
    const r = await unclearRecordFromANetworkDrop();
    const later = () => r.holdEndsAt + 1;
    // Too early: nothing asked.
    expect(await recheckChargedCheckout(r, waiting, { now: () => r.holdEndsAt - 1 })).toBe("not_due");
    expect(mockRestore).not.toHaveBeenCalled();
    // After the hold: server says not owned, the fresh store read is empty,
    // the checkout releases. Certain.
    expect(await recheckChargedCheckout(r, waiting, { now: later, platformOS: "android" })).toBe(
      "no_payment",
    );
    expect(mockCancelPurchaseIntent).toHaveBeenCalledWith("intent-1");
    expect(await loadOpenCheckout("user-1", "panic")).toBeNull();
    expect(programPending("panic")).toBeNull();
    // The one-time line above Buy.
    expect(buyGateView({ state: "ready", note: "payment_failed" }, "program").note).toBe(
      "The payment did not go through. You were not charged.",
    );
  });

  it("unclear, then the store shows a purchase: keeps waiting, never Buy", async () => {
    const r = await unclearRecordFromANetworkDrop();
    mockRestore.mockResolvedValueOnce(
      info([{ productIdentifier: "sw.tier.999", purchaseDate: new Date().toISOString() }]),
    );
    expect(
      await recheckChargedCheckout(r, waiting, { now: () => r.holdEndsAt + 1, platformOS: "android" }),
    ).toBe("keep_waiting");
    expect(mockCancelPurchaseIntent).not.toHaveBeenCalled();
    expect((await loadOpenCheckout("user-1", "panic"))?.charge).toBe("unclear");
  });

  it("unclear, and the server says the checkout was paid: keeps waiting", async () => {
    const r = await unclearRecordFromANetworkDrop();
    mockCancelPurchaseIntent.mockRejectedValueOnce(httpError(409));
    expect(
      await recheckChargedCheckout(r, waiting, { now: () => r.holdEndsAt + 1, platformOS: "android" }),
    ).toBe("keep_waiting");
    expect(await loadOpenCheckout("user-1", "panic")).not.toBeNull();
  });

  it("unclear, and the store cannot be asked (offline): keeps waiting", async () => {
    const r = await unclearRecordFromANetworkDrop();
    mockRestore.mockRejectedValueOnce(new Error("offline"));
    expect(
      await recheckChargedCheckout(r, waiting, { now: () => r.holdEndsAt + 1, platformOS: "android" }),
    ).toBe("keep_waiting");
    expect(mockCancelPurchaseIntent).not.toHaveBeenCalled();
  });

  it("the grant landed: says so, and asks the store nothing", async () => {
    const r = await unclearRecordFromANetworkDrop();
    expect(
      await recheckChargedCheckout(r, async () => "landed", { now: () => r.holdEndsAt + 1 }),
    ).toBe("landed");
    expect(mockRestore).not.toHaveBeenCalled();
  });

  async function storePendingRecord(): Promise<OpenCheckout> {
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(C.PAYMENT_PENDING_ERROR));
    expect(await purchaseCatalogItem("panic")).toEqual({ status: "pending", kind: "store_pending" });
    const saved = await loadOpenCheckout("user-1", "panic");
    expect(saved?.charge).toBe("store_pending");
    return saved as OpenCheckout;
  }

  it("the record cannot be deleted: keeps waiting, so Buy never flips back", async () => {
    const r = await unclearRecordFromANetworkDrop();
    // The record is the only one, so deleting it removes the storage key.
    (AsyncStorage.removeItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    expect(
      await recheckChargedCheckout(r, waiting, { now: () => r.holdEndsAt + 1, platformOS: "android" }),
    ).toBe("keep_waiting");
    expect(programPending("panic")).toBe("unclear");
    expect((await loadOpenCheckout("user-1", "panic"))?.charge).toBe("unclear");
  });

  it("store_pending, then it completes: the grant lands, Buy never comes back", async () => {
    const r = await storePendingRecord();
    // Within Google's window nothing is asked at all.
    expect(
      await recheckChargedCheckout(r, waiting, { now: () => r.startedAt + 2 * DAY, platformOS: "android" }),
    ).toBe("not_due");
    // It went through: the grant is what ends the wait.
    expect(
      await recheckChargedCheckout(r, async () => "landed", {
        now: () => r.startedAt + 3 * DAY + 1,
        platformOS: "android",
      }),
    ).toBe("landed");
    // And a completed payment the server has not granted yet is in the store.
    mockRestore.mockResolvedValueOnce(
      info([{ productIdentifier: "sw.tier.999", purchaseDate: new Date().toISOString() }]),
    );
    expect(
      await recheckChargedCheckout(r, waiting, {
        now: () => r.startedAt + 3 * DAY + 1,
        platformOS: "android",
      }),
    ).toBe("keep_waiting");
  });

  it("store_pending, then it lapses: Buy comes back with the failed line", async () => {
    const r = await storePendingRecord();
    onPlatform("ios");
    mockGetCustomerInfo
      .mockResolvedValueOnce(info([], CACHED))
      .mockResolvedValueOnce(info([]));
    expect(
      await recheckChargedCheckout(r, waiting, {
        now: () => r.startedAt + 26 * HOUR + 1,
        platformOS: "ios",
      }),
    ).toBe("no_payment");
    expect(mockInvalidate).toHaveBeenCalled();
    expect(await loadOpenCheckout("user-1", "panic")).toBeNull();
  });

  it("a payment the store said it took is never re-opened", async () => {
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(C.INVALID_RECEIPT_ERROR));
    expect(await purchaseCatalogItem("panic")).toEqual({ status: "pending", kind: "after_charge" });
    const r = (await loadOpenCheckout("user-1", "panic")) as OpenCheckout;
    expect(
      await recheckChargedCheckout(r, waiting, { now: () => r.startedAt + 6 * DAY }),
    ).toBe("keep_waiting");
    expect(mockRestore).not.toHaveBeenCalled();
    expect(mockCancelPurchaseIntent).not.toHaveBeenCalled();
  });
});

// ── C11 part 1 ─────────────────────────────────────────────────────────────

describe("C11: an earlier payment of the same tier may still be pending", () => {
  const now = Date.now();
  const base = {
    suspectSince: null,
    after: [] as unknown[],
    heldSince: null,
    records: [] as OpenCheckout[],
    productId: "sw.tier.999",
    now,
    platformOS: "android",
  };
  const otherPending = record({
    catalogKey: "dating",
    charge: "store_pending",
    startedAt: now - HOUR,
  });

  it("says the store still has it, and offers no Buy", () => {
    expect(buyGateView({ state: "earlier_pending" }, "program", "android")).toEqual({
      line: "Your last payment is still with Google Play.",
      busyLabel: "Waiting for Google Play",
      spinner: false,
      note: null,
    });
    expect(buyGateView({ state: "earlier_pending" }, "program", "ios")).toEqual({
      line: "Your last payment is still with the App Store.",
      busyLabel: "Waiting for the App Store",
      spinner: false,
      note: null,
    });
    // The short waits keep their spinner.
    expect(buyGateView({ state: "checking_payment" }, "program").spinner).not.toBe(false);
    expect(buyGateView({ state: "finishing_earlier" }, "program").spinner).not.toBe(false);
    expect(earlierPaymentWithStoreLine("ios")).toBe("Your last payment is still with the App Store.");
    expect(waitMessageCandidates("program")).toContain("Your last payment is still with Google Play.");
  });

  it("(a) another program's store-pending record of this tier on this phone", () => {
    expect(earlierPaymentMayBePending({ ...base, records: [otherPending] })).toBe(true);
    // Another tier, a lapsed one, or one known to be no charge does not count.
    expect(
      earlierPaymentMayBePending({ ...base, records: [{ ...otherPending, productId: "sw.tier.499" }] }),
    ).toBe(false);
    expect(
      earlierPaymentMayBePending({ ...base, records: [{ ...otherPending, startedAt: now - 4 * DAY }] }),
    ).toBe(false);
    expect(
      earlierPaymentMayBePending({ ...base, records: [{ ...otherPending, noCharge: true }] }),
    ).toBe(false);
  });

  it("(b) Google refused this tier again after a finish step in this session", () => {
    noteTierRefused("sw.tier.999");
    expect(tierHeldSince("sw.tier.999")).toBeNull(); // no finish step yet: the first refusal
    noteEarlierFinished("sw.tier.999", now - 1000);
    noteTierRefused("sw.tier.999");
    expect(tierHeldSince("sw.tier.999")).toBe(now - 1000);
    expect(
      earlierPaymentMayBePending({ ...base, heldSince: tierHeldSince("sw.tier.999") }),
    ).toBe(true);
    clearTierHeld("sw.tier.999");
    expect(tierHeldSince("sw.tier.999")).toBeNull();
  });

  it("(b) a hold ends with the store's pending window", () => {
    const lapse = storePendingLapseMs("android");
    expect(earlierPaymentMayBePending({ ...base, heldSince: now - lapse + HOUR })).toBe(true);
    expect(earlierPaymentMayBePending({ ...base, heldSince: now - lapse - 1 })).toBe(false);
  });

  it("not pending once the finish step posted one, or the store lists one since", () => {
    expect(
      earlierPaymentMayBePending({ ...base, records: [otherPending], suspectSince: now - 60_000 }),
    ).toBe(false);
    const completed = [{ productIdentifier: "sw.tier.999", purchaseDate: new Date(now - 60_000).toISOString() }];
    expect(earlierPaymentMayBePending({ ...base, records: [otherPending], after: completed })).toBe(false);
    expect(earlierPaymentMayBePending({ ...base, heldSince: now - HOUR, after: completed })).toBe(false);
    expect(latestStorePurchaseOf(completed, "sw.tier.999")).toBe(now - 60_000);
    expect(latestStorePurchaseOf([{ productIdentifier: "sw.tier.999" }], "sw.tier.999")).toBeNull();
  });

  it("nothing points at a pending payment: the ordinary note stays", () => {
    expect(earlierPaymentMayBePending(base)).toBe(false);
  });
});

// ── P5 ─────────────────────────────────────────────────────────────────────

describe("P5: one answer to 'is a payment open for this program?'", () => {
  it("reads the latch and the records, and ignores a record with no charge", () => {
    const r = record();
    expect(checkoutOpenKind("panic", [r], null)).toBe("pending");
    expect(checkoutOpenKind("panic", [{ ...r, noCharge: true }], null)).toBeNull();
    expect(checkoutOpenKind("panic", [], "unclear")).toBe("pending");
    expect(checkoutOpenKind("panic", [], "other_account")).toBe("other_account");
    expect(checkoutOpenKind("dating", [r], null)).toBeNull();
  });

  it("loads every open program of this user only", async () => {
    await saveOpenCheckout(record({ catalogKey: "panic" }));
    await saveOpenCheckout(record({ catalogKey: "dating", userId: "user-2" }));
    markProgramPending("interview", "store_pending");
    expect(await loadOpenCheckoutKinds("user-1")).toEqual({
      panic: "pending",
      interview: "pending",
    });
  });

  it("tells listeners when a record or the latch changes", async () => {
    const heard = jest.fn();
    const off = onCheckoutsChanged(heard);
    await saveOpenCheckout(record());
    markProgramPending("panic", "unclear");
    markJustOwned("panic");
    off();
    markProgramPending("other", "unclear");
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it("an open program the server now owns went through: cleared, and just owned", async () => {
    await saveOpenCheckout(record({ catalogKey: "panic" }));
    markProgramPending("panic", "store_pending");
    expect(
      await settleOwnedCheckouts("user-1", [
        { key: "panic", owned: true },
        { key: "dating", owned: true },
      ]),
    ).toEqual(["panic"]);
    expect(await loadOpenCheckout("user-1", "panic")).toBeNull();
    expect(programPending("panic")).toBeNull();
    expect(justOwnedKeys()).toEqual(["panic"]);
  });

  it("not owned yet: the record stays", async () => {
    await saveOpenCheckout(record({ catalogKey: "panic" }));
    expect(await settleOwnedCheckouts("user-1", [{ key: "panic", owned: false }])).toEqual([]);
    expect(await loadOpenCheckout("user-1", "panic")).not.toBeNull();
  });

  it("the founder's words, with no em dash", () => {
    expect(checkoutOpenLine("pending", "Panic Button")).toBe(
      "Your payment for Panic Button is still with the store. Day 1 opens when it is done.",
    );
    expect(checkoutOpenLine("other_account", "Panic Button")).toBe("Paid on your other account");
    // Home leaves the name out: the card title above already says it.
    expect(checkoutOpenShortLine("pending")).toBe(
      "Your payment is still with the store. Day 1 opens when it is done.",
    );
    expect(checkoutOpenShortLine("other_account")).toBe("Paid on your other account");
    expect(waitingForStoreLabel("android")).toBe("Waiting for Google Play");
    expect(waitingForStoreLabel("ios")).toBe("Waiting for the App Store");
    expect(boughtTitle("Panic Button")).toBe("Panic Button is yours.");
    expect(dayOneLine("Notice the fear")).toBe("Day 1: Notice the fear.");
    expect(dayOneLine("What is a block?")).toBe("Day 1: What is a block?");
    expect(START_DAY_ONE_LABEL).toBe("Start day 1");
    for (const line of [
      checkoutOpenLine("pending", "X"),
      checkoutOpenShortLine("pending"),
      waitingForStoreLabel("ios"),
      boughtTitle("X"),
      PAYMENT_FAILED_NOTE,
      earlierPaymentWithStoreLine("android"),
    ]) {
      expect(line).not.toMatch(/—/);
    }
  });
});

describe("sign-out: this session's payment memory does not reach the next account", () => {
  it("clears the pending latch, the just-bought programs and the tier holds", async () => {
    markProgramPending("panic", "unclear");
    markJustOwned("dating");
    noteEarlierFinished("sw.tier.999", Date.now());
    noteTierRefused("sw.tier.999");
    resetSessionPaymentState();
    expect(programPending("panic")).toBeNull();
    expect(justOwnedKeys()).toEqual([]);
    expect(tierHeldSince("sw.tier.999")).toBeNull();
    expect(await loadOpenCheckoutKinds("user-2")).toEqual({});
  });

  it("clearOpenCheckout says whether the record is really gone", async () => {
    expect(await clearOpenCheckout("nothing-here")).toBe(true);
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error("disk"));
    expect(await clearOpenCheckout("panic")).toBe(false);
  });
});

describe("D2: the app tells the server which checkout the store holds as pending", () => {
  const flush = () => new Promise((r) => setTimeout(r, 0));

  it("marks the checkout when the store says pending", async () => {
    mockMarkPurchaseIntentPending.mockReset().mockResolvedValue(undefined);
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(C.PAYMENT_PENDING_ERROR));
    expect(await purchaseCatalogItem("panic")).toEqual({ status: "pending", kind: "store_pending" });
    await flush();
    expect(mockMarkPurchaseIntentPending).toHaveBeenCalledTimes(1);
    expect(mockMarkPurchaseIntentPending).toHaveBeenCalledWith("intent-1");
  });

  it("marks nothing for an unclear answer, a purchase or a cancel", async () => {
    mockMarkPurchaseIntentPending.mockReset().mockResolvedValue(undefined);
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(C.NETWORK_ERROR));
    expect(await purchaseCatalogItem("panic")).toEqual({ status: "pending", kind: "unclear" });
    mockPurchaseStoreProduct.mockRejectedValueOnce(
      Object.assign(storeError(C.PURCHASE_CANCELLED_ERROR), { userCancelled: true }),
    );
    expect(await purchaseCatalogItem("dating")).toEqual({ status: "cancelled" });
    mockPurchaseStoreProduct.mockResolvedValueOnce(undefined);
    expect(await purchaseCatalogItem("dating")).toEqual({ status: "purchased" });
    await flush();
    expect(mockMarkPurchaseIntentPending).not.toHaveBeenCalled();
  });

  it("a failed mark (offline, an older server) changes nothing", async () => {
    mockMarkPurchaseIntentPending.mockReset().mockRejectedValue(Object.assign(new Error("HTTP 404"), { response: { status: 404 } }));
    mockPurchaseStoreProduct.mockRejectedValueOnce(storeError(C.PAYMENT_PENDING_ERROR));
    expect(await purchaseCatalogItem("panic")).toEqual({ status: "pending", kind: "store_pending" });
    await flush();
    expect((await loadOpenCheckout("user-1", "panic"))?.charge).toBe("store_pending");
  });
});
