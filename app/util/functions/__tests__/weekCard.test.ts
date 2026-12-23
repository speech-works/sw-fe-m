import type { WeeklyCall } from "../../../api/weeklyCall";
import { dayLabel, weekCardView } from "../weekCard";

const call = (c: Partial<WeeklyCall> = {}): WeeklyCall => ({
  open: false,
  openUntilDate: null,
  daysDone: 3,
  daysNeeded: 5,
  practisedToday: false,
  earnedThisWeek: false,
  canStillEarn: true,
  weekEndsDate: "2026-12-22",
  situation: { practiceId: "p", name: "Order a pizza" },
  ...c,
});

describe("the week card", () => {
  it.each([
    [{ daysDone: 0 }, "0 of 5 days", "Practise on 5 days this week to open it"],
    [{ daysDone: 0, daysNeeded: 3 }, "0 of 3 days", "Practise on 3 days this week to open it"],
    [{ daysDone: 3 }, "3 of 5 days", "Practise on 2 more days to open it"],
    [{ daysDone: 4 }, "4 of 5 days", "Practise on 1 more day to open it"],
    [{ daysDone: 1, daysNeeded: 3 }, "1 of 3 days", "Practise on 2 more days to open it"],
  ])("counts the days: %j", (c, hero, body) => {
    expect(weekCardView(call(c))).toMatchObject({ kind: "days", hero, body, action: "practise" });
  });

  it("an open call says until when, and offers the call", () => {
    const v = weekCardView(call({ open: true, openUntilDate: "2026-12-29", earnedThisWeek: true }));
    expect(v).toMatchObject({ kind: "open", dots: null, action: "take", caption: `Until ${dayLabel("2026-12-29")}` });
  });

  it("a taken call and a week out of reach show no dots, and the new week's first day", () => {
    for (const c of [{ earnedThisWeek: true }, { canStillEarn: false }]) {
      const v = weekCardView(call(c));
      expect(v.dots).toBeNull();
      expect(v.action).toBe("practise");
      expect(v.caption).toContain(dayLabel("2026-12-23"));
      expect(v.sheetDays).toEqual({ done: 0, needed: 5 });
    }
  });

  it("the first week's call shows 3 ticks, also when it is still open in week 2", () => {
    const open = { open: true, openUntilDate: "2026-12-29", openedWithDays: 3 };
    for (const daysNeeded of [3, 5])
      expect(weekCardView(call({ ...open, daysNeeded })).sheetDays).toEqual({ done: 3, needed: 3 });
    // An older server does not say how many days opened it.
    expect(weekCardView(call({ ...open, openedWithDays: undefined })).sheetDays).toEqual({ done: 5, needed: 5 });
  });

  it("a first week whose call is taken or out of reach shows no days at all", () => {
    for (const c of [{ earnedThisWeek: true }, { canStillEarn: false }])
      expect(weekCardView(call({ ...c, daysNeeded: 3 })).sheetDays).toBeNull();
  });

  it("an open call wins over a week that cannot earn another", () => {
    const v = weekCardView(call({ open: true, openUntilDate: "2026-12-29", canStillEarn: false }));
    expect(v.kind).toBe("open");
  });

  it("the date is the server's date in any time zone, also over a year end", () => {
    expect(dayLabel("2026-12-31", 1)).toBe(
      new Date(2027, 0, 1).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
    );
  });

  it("a first week never says later weeks need more days", () => {
    for (const daysDone of [0, 1, 2]) {
      const { hero, caption, body, dots, sheetDays } = weekCardView(call({ daysNeeded: 3, daysDone }));
      expect(JSON.stringify({ hero, caption, body, dots, sheetDays })).not.toContain("5");
    }
  });

  it("no text has a long dash or counts a missed day", () => {
    const all = [call(), call({ canStillEarn: false }), call({ earnedThisWeek: true })]
      .map((c) => JSON.stringify(weekCardView(c)))
      .join(" ");
    expect(all).not.toMatch(/\u2014|miss/i);
  });
});
