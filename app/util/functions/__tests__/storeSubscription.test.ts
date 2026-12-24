import {
  APPLE_CANCEL_HELP_URL,
  STORE_SUBSCRIPTIONS_URL,
  deleteAccountRenewalNotice,
  deviceStoreFor,
} from "../storeSubscription";
import type { User } from "../../../api/users";

type M = NonNullable<User["membership"]>;

describe("deviceStoreFor", () => {
  it("maps the platform to its store", () => {
    expect(deviceStoreFor("ios")).toBe("app_store");
    expect(deviceStoreFor("android")).toBe("play_store");
    expect(deviceStoreFor("web")).toBeNull();
  });
});

describe("deleteAccountRenewalNotice", () => {
  const renewing = (over: Partial<M> = {}): M =>
    ({
      active: true,
      source: "purchase",
      willRenew: true,
      store: "app_store",
      ...over,
    }) as M;

  it("says nothing when nothing renews", () => {
    expect(deleteAccountRenewalNotice(null, "ios")).toBeNull();
    expect(deleteAccountRenewalNotice(renewing({ active: false }), "ios")).toBeNull();
    expect(deleteAccountRenewalNotice(renewing({ willRenew: false }), "ios")).toBeNull();
    expect(deleteAccountRenewalNotice(renewing({ willRenew: undefined }), "ios")).toBeNull();
    expect(deleteAccountRenewalNotice(renewing({ source: "pack_bonus" }), "ios")).toBeNull();
    expect(deleteAccountRenewalNotice(renewing({ source: "grant" }), "ios")).toBeNull();
  });

  it("an App Store plan on an iPhone opens the native sheet", () => {
    expect(deleteAccountRenewalNotice(renewing(), "ios")).toEqual({
      line: "Your membership keeps renewing until you cancel it in the App Store.",
      manage: { kind: "native" },
    });
  });

  it("a Google Play plan on Android opens the native place", () => {
    expect(deleteAccountRenewalNotice(renewing({ store: "play_store" }), "android")).toEqual({
      line: "Your membership keeps renewing until you cancel it in Google Play.",
      manage: { kind: "native" },
    });
  });

  it("an Apple plan on Android says with Apple and opens Apple's steps", () => {
    expect(deleteAccountRenewalNotice(renewing(), "android")).toEqual({
      line: "Your membership keeps renewing until you cancel it with Apple.",
      manage: { kind: "url", url: APPLE_CANCEL_HELP_URL },
    });
  });

  it("a Google Play plan on an iPhone opens Google Play's page", () => {
    expect(deleteAccountRenewalNotice(renewing({ store: "play_store" }), "ios")).toEqual({
      line: "Your membership keeps renewing until you cancel it in Google Play.",
      manage: { kind: "url", url: STORE_SUBSCRIPTIONS_URL.play_store },
    });
  });

  it("an unknown store falls back to this device's store", () => {
    for (const store of [null, undefined, "unknown", "stripe"] as const) {
      expect(deleteAccountRenewalNotice(renewing({ store }), "android")).toEqual({
        line: "Your membership keeps renewing until you cancel it in Google Play.",
        manage: { kind: "native" },
      });
      expect(deleteAccountRenewalNotice(renewing({ store }), "ios")?.line).toBe(
        "Your membership keeps renewing until you cancel it in the App Store.",
      );
    }
  });

  it("says nothing with no store to name", () => {
    expect(deleteAccountRenewalNotice(renewing({ store: null }), "web")).toBeNull();
  });
});
