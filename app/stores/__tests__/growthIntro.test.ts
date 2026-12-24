import {
  useOnboardingNudgeStore,
  completedOnboardingToday,
} from "../onboardingNudge";

/**
 * ============================================================================
 * ONE INTRODUCTION, AND ONE INTERRUPTION PER DAY
 * ----------------------------------------------------------------------------
 * Two policies live on this store and both are about not asking somebody for
 * the same thing twice. Pure functions and plain state, so they can be argued
 * with here rather than by mounting a navigator.
 * ============================================================================
 */

const reset = () =>
  useOnboardingNudgeStore.setState({
    skippedAt: null,
    completedAt: null,
  });

describe("completedOnboardingToday", () => {
  it("is false when they have never finished", () => {
    expect(completedOnboardingToday({ completedAt: null })).toBe(false);
  });

  it("is true on the day itself, so nothing else takes the screen", () => {
    // Thirteen questions about what you avoid and how much it distresses you is
    // enough for one day. The mood check reads this and stands down.
    expect(completedOnboardingToday({ completedAt: Date.now() })).toBe(true);
  });

  it("is false the next day, so the mood check comes back on its own", () => {
    // A suppression, not a cancellation — a calendar day, so it ends at a
    // boundary the user would recognise rather than 24 hours after whenever
    // they happened to finish.
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    expect(completedOnboardingToday({ completedAt: yesterday.getTime() })).toBe(
      false,
    );
  });

  it("is false for a completion a year ago today", () => {
    // Guards the obvious implementation slip — comparing month and date while
    // forgetting the year.
    const lastYear = new Date();
    lastYear.setFullYear(lastYear.getFullYear() - 1);
    expect(completedOnboardingToday({ completedAt: lastYear.getTime() })).toBe(
      false,
    );
  });
});

describe("markCompleted", () => {
  beforeEach(reset);

  it("also spends the skip, so a finisher is not left quieted", () => {
    useOnboardingNudgeStore.getState().markSkipped();
    expect(useOnboardingNudgeStore.getState().skippedAt).not.toBeNull();

    useOnboardingNudgeStore.getState().markCompleted();
    expect(useOnboardingNudgeStore.getState().skippedAt).toBeNull();
    expect(useOnboardingNudgeStore.getState().completedAt).not.toBeNull();
  });
});
