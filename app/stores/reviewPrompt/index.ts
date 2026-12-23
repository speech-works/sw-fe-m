import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";

/**
 * When we may show the store's own "rate this app" sheet.
 *
 * Ratings are a ranking signal on Google Play, and the app had no way to ask
 * (decided 2026-12-01, see docs/product/play-store-listing.md). The ask is
 * only made after a good moment, never after a hard one, and rarely:
 *
 * - from the 3rd day the person has finished something, not on day one;
 * - at most once every 60 days (Play and Apple also cap it on their side);
 * - never on a day the person logged a sad or angry mood.
 *
 * Per device on purpose: the store's own quota is per store account, not per
 * Speechworks account, so a logout does not reset it. Holds no entitlement.
 */
export const REVIEW_MIN_ACTIVE_DAYS = 3;
export const REVIEW_GAP_MS = 60 * 24 * 60 * 60 * 1000;
/** Only the count matters past the threshold, so the list stays short. */
const MAX_DAYS_KEPT = REVIEW_MIN_ACTIVE_DAYS;

interface ReviewPromptState {
  /** Local dates (YYYY-MM-DD) on which something was finished, newest last. */
  activeDays: string[];
  /** When the sheet was last requested. Null means never. */
  lastAskedAt: number | null;
  noteActiveDay: (day: string) => void;
  markAsked: (now: number) => void;
}

export const useReviewPromptStore = create<ReviewPromptState>()(
  persist(
    (set) => ({
      activeDays: [],
      lastAskedAt: null,
      noteActiveDay: (day) =>
        set((s) =>
          s.activeDays.includes(day)
            ? s
            : { activeDays: [...s.activeDays, day].slice(-MAX_DAYS_KEPT) },
        ),
      markAsked: (now) => set({ lastAskedAt: now }),
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_REVIEW_PROMPT,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

export function shouldAskForReview(input: {
  activeDays: string[];
  lastAskedAt: number | null;
  now: number;
  /** True when today's mood check said sad or angry. */
  hardDay: boolean;
}): boolean {
  if (input.hardDay) return false;
  if (input.activeDays.length < REVIEW_MIN_ACTIVE_DAYS) return false;
  if (input.lastAskedAt === null) return true;
  return input.now - input.lastAskedAt >= REVIEW_GAP_MS;
}
