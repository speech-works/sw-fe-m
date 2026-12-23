import { REVIEW_GAP_MS, shouldAskForReview } from "..";

const now = Date.UTC(2026, 11, 1);
const three = ["2026-11-28", "2026-11-30", "2026-12-01"];

describe("shouldAskForReview", () => {
  it("waits for the 3rd active day", () => {
    expect(shouldAskForReview({ activeDays: three.slice(0, 2), lastAskedAt: null, now, hardDay: false })).toBe(false);
    expect(shouldAskForReview({ activeDays: three, lastAskedAt: null, now, hardDay: false })).toBe(true);
  });

  it("never asks on a hard day", () => {
    expect(shouldAskForReview({ activeDays: three, lastAskedAt: null, now, hardDay: true })).toBe(false);
  });

  it("asks again only after 60 days", () => {
    expect(shouldAskForReview({ activeDays: three, lastAskedAt: now - REVIEW_GAP_MS + 1, now, hardDay: false })).toBe(false);
    expect(shouldAskForReview({ activeDays: three, lastAskedAt: now - REVIEW_GAP_MS, now, hardDay: false })).toBe(true);
  });
});
