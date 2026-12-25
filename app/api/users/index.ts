import axiosClient from "../axiosClient";
import { XPLog } from "../userXP/types";
import { ToolNudgeDirective } from "../tools/types";
import { ToolType } from "../tools/types";
import { AvatarManifest } from "../../types/avatar";
import type { CrisisResource } from "../crisis";

export interface User {
  id: string;
  email: string;
  /**
   * Authorization role, sent by GET /users/me (the whole user row is spread
   * into it). "reviewer" users may get free review calls inside assigned
   * programs, which the call pre-check must not refuse. Absent on an older
   * payload, and absent means "not known".
   */
  role?: "user" | "admin" | "reviewer" | string;
  bio?: string;
  name: string;
  profilePictureUrl?: string;
  dob?: Date;
  phoneNumber?: string;
  /**
   * ISO 3166-1 alpha-2, from the device region (syncDeviceCountry). Picks the
   * crisis helpline server-side.
   */
  countryCode?: string | null;

  links?: {
    social: {
      twitter?: string;
      github?: string;
      linkedin?: string;
      website?: string;
      facebook?: string;
      instagram?: string;
      whatsapp?: string;
      youtube?: string;
      tiktok?: string;
      reddit?: string;
      other?: string;
    };
  };

  totalXp?: number;
  xpLogs?: XPLog[];
  /**
   * A store plan somebody bought before memberships were taken out of the app.
   * Read in one place: deleting the account does not stop the store billing it.
   */
  membership?: {
    active: boolean;
    willRenew?: boolean;
    /** Only "purchase" is a store subscription. */
    source?: "purchase" | "pack_bonus" | "grant" | "unlimited" | null;
    /** Which store bills it. */
    store?: "app_store" | "play_store" | "stripe" | "unknown" | null;
  };
  level?: number;
  /**
   * Energy: how much they can practise before they have to wait. Counted in
   * points. Read it only through util/functions/energy.ts.
   */
  currentStamina?: number;
  /** ISO time from which the running point comes back. */
  lastStaminaUpdate?: string;
  maxStaminaCap?: number;
  staminaRegenRateMs?: number;
  practiceStaminaCost?: number;

  createdAt?: Date;
  updatedAt?: Date;
  lastLogin?: Date;

  // required for onboarding logic
  hasCompletedOnboarding?: boolean;
  onboardingVersionCompleted?: string | null;

  // Other optional backend fields
  password?: string;
  isVerified?: true;
  oauthId?: string;
  oauthProvider?: string;
  stripeCustomerId?: string;
  fearedSounds?: string[];

  // Practice Buddy (v1) — backend-provided
  referralCode?: string; // the user's own shareable invite code
  invitedByUserId?: string | null; // who invited them (null if organic)
  acquisitionSource?: "organic" | "buddy_invite";

  /**
   * Fluency-aid over-reliance nudge to surface on the activity start screen,
   * computed server-side and delivered with the user payload. Null when no
   * nudge is due (below threshold, within frequency cap, or insufficient data).
   */
  toolNudge?: ToolNudgeDirective | null;

  /** User-owned avatar (Phase D). Null until the first Save in the Avatar
   *  Studio; the client renders the default avatar for null. Mirrors the
   *  backend's `AvatarManifestData` and flows through `updateMyUser`. */
  avatarManifest?: AvatarManifest | null;

  vacationMode?: boolean;

  // Consent (production-readiness pass, WS5) — server-side record so a
  // reinstall doesn't silently re-collect consent that was already given.
  aiCallConsentAt?: Date | null;
  researchConsent?: boolean;
  researchConsentAt?: Date | null;
  consentVersion?: string | null;
}

/**
 * The part of GET /users/me/level-stage this app reads: the level and the XP
 * around it. The server also sends old stage names (title, stages, ...) for
 * older app versions; they are not shown any more, so they are not typed here.
 */
export interface LevelStage {
  level: number;
  currentLevelXpFloor: number;
  nextLevelXpCeiling: number;
  totalXp: number;
}

// Update user by ID
export async function updateUserById(
  id: string,
  user: Partial<Omit<User, "id" | "password" | "createdAt">>,
): Promise<User> {
  try {
    const response = await axiosClient.patch(`/users/${id}`, user);
    return response.data;
  } catch (error) {
    console.error("Error updating user:", error);
    throw error;
  }
}

// Permanently delete the authenticated user's own account. The server reads the
// user id from the verified auth token (DELETE /users/me), so the client never
// supplies an id; a user can only ever delete themselves.
export async function deleteMe(): Promise<void> {
  try {
    await axiosClient.delete("/users/me");
  } catch (error) {
    console.error("Error deleting account:", error);
    throw error;
  }
}

// Get my user (current authenticated user)
export async function getMyUser(): Promise<User> {
  try {
    const response = await axiosClient.get("/users/me");
    return response.data;
  } catch (error) {
    console.error("Error getting current user:", error);
    throw error;
  }
}

// Update the current authenticated user (PATCH /users/me)
export async function updateMyUser(
  updates: Partial<Omit<User, "id" | "password" | "createdAt">>,
): Promise<User> {
  try {
    const response = await axiosClient.patch("/users/me", updates);
    return response.data;
  } catch (error) {
    console.error("Error updating current user:", error);
    throw error;
  }
}

/**
 * Dismiss the fluency-aid over-reliance nudge for a tool. Starts the 14-day
 * server-side frequency cap. Fired only when the user actually dismisses.
 */
export async function dismissToolNudge(tool: ToolType): Promise<void> {
  try {
    await axiosClient.post("/users/me/tool-nudge/dismiss", { tool });
  } catch (error) {
    console.error("Error dismissing tool nudge:", error);
    throw error;
  }
}

/**
 * Record server-side that the user acknowledged the AI-call consent modal
 * (production-readiness pass, WS5). Fire-and-forget — the FE gate itself
 * relies on the local `useAICallConsentStore` for the offline/first-run case.
 */
export async function postAiCallConsent(consentVersion?: string): Promise<void> {
  try {
    await axiosClient.post("/users/me/consent/ai-call", { consentVersion });
  } catch (error) {
    console.error("Error recording AI-call consent:", error);
    throw error;
  }
}

/**
 * Set (or revoke) the optional, opt-in research-use consent (WS5).
 */
export async function postResearchConsent(enabled: boolean): Promise<{ researchConsent: boolean }> {
  try {
    const response = await axiosClient.post("/users/me/consent/research", { enabled });
    return response.data;
  } catch (error) {
    console.error("Error setting research consent:", error);
    throw error;
  }
}

// Get the current user's level and XP progress
export async function getLevelStage(): Promise<LevelStage> {
  try {
    const response = await axiosClient.get("/users/me/level-stage");
    return response.data;
  } catch (error) {
    console.error("Error getting level stage:", error);
    throw error;
  }
}

// Mirrors backend EntitlementKey (src/models/Entitlement.ts) — kept in sync
// manually. Pack keys are `pack:<slug>` (any pack in the server catalog).
export type EntitlementKey = `pack:${string}` | "membership" | "founderCohort";

/** The calls one owned program comes with. They can only be used in that program. */
export interface ProgramCalls {
  key: string;
  packId: string;
  /** Calls that can start in this program now. */
  left: number;
  /** Calls each round of the program comes with. */
  perRound: number;
  /** ISO time when a round started early gets its calls. Null: nothing waits. */
  nextAt: string | null;
}

export interface Wallet {
  /** Every call together, whatever it is for. Older servers send only this. */
  balance: number;
  /** Calls that can be used anywhere. */
  openCalls?: number;
  programCalls?: ProgramCalls[];
  entitlements: EntitlementKey[];
  founderCohort: boolean;
  /**
   * The Weekly Call is open. The server answers from the same code that starts
   * a call, so do not work this out in the app.
   */
  freeCallAvailable?: boolean;
  /** Always null since the Weekly Call. Kept in the answer for older apps. */
  nextFreeCallAt?: string | null;
}

// One purchasable pack from GET /users/me/offers. The store `tierProductId`
// and price are display hints; the authoritative price is re-resolved by the
// backend when a purchase intent is created (SPEECHWORKS-STRATEGY.md §6.14).
export interface OfferItem {
  key: string;
  title: string;
  shelf: "small" | "regular" | "deep";
  tierProductId: string;
  priceInr: number;
  priceUsd: number;
  /**
   * The pack's standing shelf price, in our own two-currency price book.
   *
   * FALLBACK ONLY — prefer `anchorTierProductId`. These come off a hardcoded
   * backend constant whose own header says the store is the source of truth, so
   * the moment a store price point or a regional override diverges they stop
   * describing what anyone is charged. Striking one of these over a real store
   * price is how a fabricated "was" gets on screen, which is why
   * `resolvePriceDisplay` only reaches for them when no store anchor resolved,
   * and only for an INR or USD buyer.
   */
  anchorPriceInr: number;
  anchorPriceUsd: number;
  /**
   * The STORE PRODUCT ID of the tier the anchor quotes — the "was" as its own
   * purchasable product. Look it up in the store exactly like `tierProductId`
   * and the struck price becomes a real, store-localized string in the buyer's
   * own currency, so the launch/founder discount is visible in all ~170
   * countries instead of only the two we keep a price book for.
   *
   * Null when nothing is discounted, or when the backend cannot name a tier to
   * anchor against. Treat null — and a missing field, from a backend older than
   * this contract — identically: no store anchor is available, fall back to
   * `anchorPriceInr`/`anchorPriceUsd`, and show no strike in any other currency
   * rather than converting one ourselves.
   */
  anchorTierProductId: string | null;
  owned: boolean;
  /**
   * The pack this offer sells, for opening GET /packs/{id}/brochure.
   * Null means the catalog advertises something no pack delivers — a config
   * mistake the backend's catalog:verify and boot-time drift check both flag.
   * Treat null as "not openable" rather than assuming a pack exists.
   */
  packId: string | null;
  /** Length of the guided arc in days, for "8-day guided arc". Null if none. */
  arcDays: number | null;
  /** One-line pitch, straight from the pack — never written in the app. */
  blurb: string | null;
  /**
   * A remote cover set in the console. Optional because an older backend does
   * not send it, and secondary to the art this build ships: resolve it through
   * `programCoverFor`, never by reading it directly.
   */
  coverImage?: string | null;
  /**
   * True for 30 days after the program launched, so somebody who owns the
   * other programs notices a new one. The tier word on its card becomes "NEW"
   * (`programShelfLabel`). Optional because an older backend does not send it;
   * missing reads as not new. Display only: it never changes the order.
   */
  isNew?: boolean;
  /** AI practice calls bundled with the pack. 0 for most; 8–10 on premium. */
  creditGrantAmount: number;
  /**
   * Why this pack was matched to this user, or null when we have no signal
   * that justifies a claim. Render a "matched to you" badge ONLY when present
   * — the backend refuses to fabricate one.
   */
  match: { level: "top" | "strong"; reason?: string } | null;
}

export interface Offers {
  isFounderCohort: boolean;
  /**
   * How much the backend actually knows about this user.
   * `"none"` = no onboarding signal at all: show NO match badges anywhere and
   * prompt onboarding instead. `"intent"` = they told us their situations/goal
   * but haven't finished onboarding. `"full"` = clinical baseline exists too.
   */
  signalLevel: "none" | "intent" | "full";
  /**
   * Set only when the assessment marks this user in crisis. The items then
   * carry no match and arrive in catalogue order: sell nothing, and show this
   * helpline where a recommendation would have gone.
   */
  crisisSupport?: CrisisResource | null;
  /** For 7 days after crisis help: a card on top of Programs. Nothing else changes, Home least of all. */
  supportCard?: CrisisResource | null;
  /** Ranked best-first by the backend. Render in the order given. */
  items: OfferItem[];
  /**
   * The server's emergency stop on selling. While true, no surface may open a
   * store sheet. Owned content and Restore keep working. Absent on an older
   * server, and absent means false.
   */
  purchasesPaused?: boolean;
}

// Response of POST /users/me/purchase-intent — the store tier to buy for a pack.
export interface PurchaseIntentResponse {
  intentId: string;
  tierProductId: string;
  priceInr: number;
  priceUsd: number;
}

// GET /users/me/wallet — call-credit balance + active entitlements
// (PAYMENTS-PLAN.md §2). Lazily triggers a RevenueCat reconcile server-side.
export async function getWallet(): Promise<Wallet> {
  try {
    const response = await axiosClient.get("/users/me/wallet");
    return response.data;
  } catch (error) {
    console.error("Error getting wallet:", error);
    throw error;
  }
}

/**
 * The reconcile endpoint's answer: the wallet, plus whether the reconcile it
 * was asked to run actually finished.
 *
 * The flag matters because the endpoint deliberately does NOT fail when
 * RevenueCat is unreachable — it still returns the wallet it has, so a store
 * outage never turns into a 500 in the user's face. Without `reconciled` the
 * app could not tell "we checked and you own nothing" from "we could not
 * check", and those two owe the user completely different sentences.
 *
 * Optional, and absent means TRUE: an older build of the backend answers with a
 * plain Wallet, and treating that silence as a failure would tell every user
 * their restore did not complete when it did.
 */
export interface ReconciledWallet extends Wallet {
  reconciled?: boolean;
  /**
   * True when a restore found store purchases that belong to ANOTHER
   * Speechworks account. Absent on an older server, and absent means false.
   */
  foreignPurchases?: boolean;
  /**
   * One entry per store purchase another Speechworks account paid for, with
   * RevenueCat's purchase date (ISO) or null. Absent on an older server. Read
   * through `foreignItemMatchesAttempt`, which tolerates any shape.
   */
  foreignPurchaseItems?: { productId: string; purchasedAt: string | null }[];
}

/**
 * POST /users/me/wallet/reconcile — force a RevenueCat reconcile NOW and return
 * the wallet that results from it.
 *
 * GET /users/me/wallet also reconciles, but lazily and at most once every ten
 * minutes per user. Both screens that host a Restore Purchases button load the
 * wallet when they open, which spends that window before the user's thumb can
 * reach the button, so restore had nothing left to trigger. This route bypasses
 * the throttle; it exists for restore and should not be used for ordinary
 * wallet reads.
 */
export async function reconcileWallet(): Promise<ReconciledWallet> {
  try {
    const response = await axiosClient.post("/users/me/wallet/reconcile");
    return response.data;
  } catch (error) {
    console.error("Error reconciling wallet:", error);
    throw error;
  }
}

// GET /users/me/offers — the available packs with resolved tier/price.
export async function getOffers(): Promise<Offers> {
  try {
    const response = await axiosClient.get("/users/me/offers");
    return response.data;
  } catch (error) {
    console.error("Error getting offers:", error);
    throw error;
  }
}

// POST /users/me/purchase-intent/{intentId}/cancel: the store took no money
// (cancelled sheet, declined card), so the backend releases the checkout and a
// fair retry is not held behind its 15-minute "checkout in progress" guard.
export async function cancelPurchaseIntent(intentId: string): Promise<void> {
  await axiosClient.post(
    `/users/me/purchase-intent/${encodeURIComponent(intentId)}/cancel`,
  );
}

// POST /users/me/purchase-intent/{intentId}/pending: the store holds this
// checkout's payment as pending (Google Play pending, Apple Ask to Buy). The
// server then gives a payment that arrives much later to THIS checkout, not a
// newer one at the same price. A hint only: it unlocks nothing. Older servers
// answer 404, which the caller ignores.
export async function markPurchaseIntentPending(intentId: string): Promise<void> {
  await axiosClient.post(
    `/users/me/purchase-intent/${encodeURIComponent(intentId)}/pending`,
  );
}

// POST /users/me/purchase-intent — tell the backend which pack the user wants;
// it returns the store tier SKU to purchase (the authoritative price decision).
export async function createPurchaseIntent(
  catalogItemKey: string,
): Promise<PurchaseIntentResponse> {
  try {
    const response = await axiosClient.post("/users/me/purchase-intent", {
      catalogItemKey,
    });
    return response.data;
  } catch (error) {
    console.error("Error creating purchase intent:", error);
    throw error;
  }
}
