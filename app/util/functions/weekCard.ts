import type { WeeklyCall } from "../../api/weeklyCall";

/**
 * What Home says about the Weekly Call. Type-only imports, so it is tested
 * without the API barrel. Missed days are never counted or mentioned.
 */

/** A server date (YYYY-MM-DD) as the reader's own calendar shows it. */
export function dayLabel(date: string, plusDays = 0): string {
  const [y, m, d] = date.split("-").map(Number);
  // Noon, so no clock change can move it to another day.
  return new Date(y, m - 1, d + plusDays, 12).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** Practice days a week needs. The server says fewer in a first week, and only then. */
const FULL_WEEK = 5;

export type WeekCardKind = "days" | "open" | "taken" | "nextWeek";

export interface WeekCardView {
  kind: WeekCardKind;
  /** Null hides the dots. */
  dots: { done: number; needed: number } | null;
  /** The small card on Home. */
  hero: string;
  caption: string;
  /** The sheet behind it. */
  title: string;
  /**
   * The days round the phone. A week that cannot earn shows the next one, empty.
   * Null in a first week, which never says that later weeks need more days.
   */
  sheetDays: { done: number; needed: number } | null;
  situation: string | null;
  body: string;
  action: "practise" | "take";
}

export function weekCardView(call: WeeklyCall): WeekCardView {
  const situation = call.situation?.name ?? null;

  if (call.open && call.openUntilDate) {
    const days = call.openedWithDays ?? call.daysNeeded;
    const until = dayLabel(call.openUntilDate);
    return {
      kind: "open",
      dots: null,
      hero: "Call open",
      caption: `Until ${until}`,
      title: "Your Weekly Call",
      sheetDays: { done: days, needed: days },
      situation,
      body: `Open until ${until}`,
      action: "take",
    };
  }

  const newWeek = dayLabel(call.weekEndsDate, 1);
  // The next week is never a first week.
  const freshWeek = call.daysNeeded < FULL_WEEK ? null : { done: 0, needed: FULL_WEEK };
  if (call.earnedThisWeek) {
    return {
      kind: "taken",
      dots: null,
      hero: "Next week",
      caption: `Starts ${newWeek}`,
      title: "Your next Weekly Call",
      sheetDays: freshWeek,
      situation,
      body: `Your new week starts ${newWeek}`,
      action: "practise",
    };
  }

  if (!call.canStillEarn) {
    return {
      kind: "nextWeek",
      dots: null,
      hero: "Next week",
      caption: `Starts ${newWeek}`,
      title: "Next week's Weekly Call",
      sheetDays: freshWeek,
      situation,
      body: `Your new week starts ${newWeek}`,
      action: "practise",
    };
  }

  const done = Math.min(call.daysDone, call.daysNeeded);
  const left = call.daysNeeded - done;
  return {
    kind: "days",
    dots: { done, needed: call.daysNeeded },
    hero: `${done} of ${call.daysNeeded} days`,
    caption: "Then your call opens",
    title: "Your Weekly Call",
    sheetDays: { done, needed: call.daysNeeded },
    situation,
    // The whole rule, one step at a time (founder pick, 23 Dec 2026: no page that explains it).
    body:
      done > 0
        ? `Practise on ${left} more ${left === 1 ? "day" : "days"} to open it`
        : `Practise on ${left} days this week to open it`,
    action: "practise",
  };
}
