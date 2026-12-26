import type { User } from "../../api/users";

export type StoreKey = "app_store" | "play_store";

/** The store this device buys from, or null where there is none. */
export function deviceStoreFor(os: string): StoreKey | null {
  if (os === "ios") return "app_store";
  if (os === "android") return "play_store";
  return null;
}

/** The store's name as a reader would say it, inside a sentence. */
function storeName(store: StoreKey): string {
  return store === "app_store" ? "the App Store" : "Google Play";
}

/**
 * Apple's own help page for cancelling a subscription. Covers people with no
 * Apple device (Windows PC, Android). Apple does not let us cancel an App Store
 * subscription for the customer, and its subscriptions web address does nothing
 * on an Android phone, so this is the one place that helps them.
 */
export const APPLE_CANCEL_HELP_URL = "https://support.apple.com/118428";

export const STORE_SUBSCRIPTIONS_URL: Record<StoreKey, string> = {
  app_store: "https://apps.apple.com/account/subscriptions",
  play_store: "https://play.google.com/store/account/subscriptions",
};

/**
 * ===========================================================================
 * DELETING THE ACCOUNT DOES NOT STOP THE STORE BILLING
 * ---------------------------------------------------------------------------
 * Apple and Google bill the plan, not us, so deleting a Speechworks account
 * leaves the store subscription running. Somebody about to delete needs to
 * hear that, and needs a way to cancel.
 *
 * Only for a store plan that renews: `source === "purchase"` and
 * `willRenew === true`. Free days and grants renew nothing.
 *
 * The store is the plan's own; when the server does not say which (missing,
 * "unknown", or Stripe), it is this device's store. The way to manage it:
 *   same store as this phone   the native manage sheet (manageSubscriptions)
 *   Apple plan on Android      Apple's own steps (APPLE_CANCEL_HELP_URL)
 *   Play plan on an iPhone     Google Play's subscriptions page
 * ===========================================================================
 */
export type DeleteAccountManage =
  | { kind: "native" }
  | { kind: "url"; url: string };

export interface DeleteAccountRenewalNotice {
  line: string;
  manage: DeleteAccountManage;
}

export function deleteAccountRenewalNotice(
  membership: User["membership"] | null | undefined,
  platformOS: string,
): DeleteAccountRenewalNotice | null {
  const m = membership;
  if (!m?.active || m.willRenew !== true || m.source !== "purchase") return null;

  const deviceStore = deviceStoreFor(platformOS);
  const store: StoreKey | null =
    m.store === "app_store" || m.store === "play_store" ? m.store : deviceStore;
  if (!store) return null;

  // No App Store on an Android phone: there, the plan is cancelled with Apple.
  if (store === "app_store" && deviceStore !== "app_store") {
    return {
      line: "Your membership keeps renewing until you cancel it with Apple.",
      manage: { kind: "url", url: APPLE_CANCEL_HELP_URL },
    };
  }
  return {
    line: `Your membership keeps renewing until you cancel it in ${storeName(store)}.`,
    manage:
      store === deviceStore
        ? { kind: "native" }
        : { kind: "url", url: STORE_SUBSCRIPTIONS_URL[store] },
  };
}
