import * as StoreReview from "expo-store-review";
import { MoodType } from "../../api/moodCheck/types";
import { useMoodCheckStore } from "../../stores/mood";
import { hasOpenModalExcept } from "../../stores/nativeModal";
import {
  shouldAskForReview,
  useReviewPromptStore,
} from "../../stores/reviewPrompt";
import { getLocalTodayDateString } from "./date";

/** Call when the person finishes something. Counts days, not activities. */
export function noteActiveDay(): void {
  useReviewPromptStore.getState().noteActiveDay(getLocalTodayDateString());
}

/** Lets the next screen settle so the sheet does not land mid-transition. */
const SETTLE_MS = 700;

/**
 * Show the store's rating sheet if now is a good moment for it. Call only from
 * the exit of a good moment (a finished program day, a finished program).
 * Safe to call often: the rules in stores/reviewPrompt decide, and the store
 * itself may still choose not to show anything.
 */
export function askForReviewSoon(): void {
  setTimeout(() => {
    void askForReview();
  }, SETTLE_MS);
}

async function askForReview(): Promise<void> {
  try {
    const mood = useMoodCheckStore.getState();
    // lastRecordedDate, not hasRecordedToday: the flag can still be
    // yesterday's until the store's daily reset runs.
    const hardDay =
      mood.lastRecordedDate === getLocalTodayDateString() &&
      (mood.moodType === MoodType.SAD || mood.moodType === MoodType.ANGRY);
    const { activeDays, lastAskedAt, markAsked } =
      useReviewPromptStore.getState();
    const now = Date.now();
    if (!shouldAskForReview({ activeDays, lastAskedAt, now, hardDay })) return;
    // Never on top of another sheet (mood check, level-up, notifications).
    if (hasOpenModalExcept("")) return;
    if (!(await StoreReview.isAvailableAsync())) return;
    if (!(await StoreReview.hasAction())) return;
    markAsked(now);
    await StoreReview.requestReview();
  } catch (e) {
    console.warn("[askForReview] skipped:", e);
  }
}
