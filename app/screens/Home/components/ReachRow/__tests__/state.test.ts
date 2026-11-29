import { MAX_DOTS, countWord, resolveReachRow, rowRepeatsPlanCard } from "../state";
import type { ProgramGoal, ReachSummary } from "../../../../../api/programGoals/types";

const goal = (text: string): ProgramGoal => ({
  id: text,
  noun: text,
  text,
  rank: 0,
  report: "FULL",
  reportedAt: null,
  closedAt: null,
  answerType: "deed",
  reportStyle: "did_it",
});

const sum = (over: Partial<ReachSummary>): ReachSummary => ({
  total: 0,
  done: 0,
  waiting: 0,
  predictions: 0,
  latestDone: null,
  oldestWaiting: null,
  oldestUnreported: null,
  ...over,
});

const planned = (text: string, plannedFor: string): ProgramGoal => ({
  ...goal(text),
  report: "PLANNED",
  reportStyle: "did_it_planned",
  plannedFor,
});

describe("resolveReachRow", () => {
  it("says today is the day when a plan's day has come", () => {
    const s = resolveReachRow(
      sum({ total: 3, waiting: 1, oldestWaiting: planned("Tell Priya", "2026-11-04") }),
    )!;
    expect(s.kind).toBe("planned");
    expect(s.eyebrow).toBe("YOUR PLAN FOR TODAY");
    expect(s.said).toBe("Tell Priya");
  });

  it("names the day of a plan still ahead, never an empty sentence", () => {
    const s = resolveReachRow(
      sum({ total: 3, waiting: 1, nextPlanned: planned("Tell Priya", "2026-11-04") }),
    )!;
    expect(s.kind).toBe("planned");
    expect(s.eyebrow).toMatch(/^PLANNED FOR /);
    expect(s.said).toBe("Tell Priya");
    expect(s.sub).toBe("You get a reminder that morning.");
  });

  it("keeps the old row when the oldest waiting goal is not a plan", () => {
    const s = resolveReachRow(
      sum({
        total: 3,
        waiting: 2,
        oldestWaiting: { ...goal("Tell Sam"), report: "NONE" },
        nextPlanned: planned("Tell Priya", "2026-11-04"),
      }),
    )!;
    expect(s.kind).toBe("none_done");
    expect(s.said).toBe("Tell Sam");
  });

  it("explains itself, and asks, only when nothing has ever been set", () => {
    const s = resolveReachRow(sum({}))!;
    expect(s.kind).toBe("empty");
    expect(s.cta).toBeTruthy();
    // Zero of zero is not a number worth printing.
    expect(s.dots.total).toBe(0);
    expect(s.glow).toBe("none");
  });

  it("is the only state with a button", () => {
    const others = [
      sum({ total: 3, oldestUnreported: goal("a") }),
      sum({ total: 3, waiting: 3, oldestWaiting: goal("a") }),
      sum({ total: 3, done: 1, waiting: 2, latestDone: goal("a") }),
      sum({ total: 3, done: 3, latestDone: goal("a") }),
      sum({ total: 3, predictions: 3 }),
    ];
    for (const s of others) expect(resolveReachRow(s)!.cta).toBeNull();
  });

  it('never counts a "No need" goal as still on the list (A6)', () => {
    // The server leaves No need goals out of `total`: two done and one No
    // need is everything they set out to do, not two of three.
    const s = resolveReachRow(
      sum({ total: 2, noNeed: 1, done: 2, latestDone: goal("a") }),
    )!;
    expect(s.kind).toBe("all_done");
    expect(s.dots).toEqual({ total: 2, done: 2 });
  });

  it('says nothing is waiting when every goal is "No need", and offers no explainer', () => {
    const s = resolveReachRow(sum({ total: 0, noNeed: 3 }))!;
    expect(s.kind).toBe("no_need");
    expect(s.said).toBe("You decided none of these need doing");
    expect(s.sub).toBe("Nothing on your list is waiting.");
    expect(s.cta).toBeNull();
    expect(s.glow).toBe("none");
  });

  // ── THE LIGHT ───────────────────────────────────────────────────────────
  it("never lights up before something has been done", () => {
    const unlit = [
      sum({}),
      sum({ total: 3, waiting: 3, oldestWaiting: goal("a") }),
      sum({ total: 3, predictions: 3 }),
    ];
    for (const s of unlit) expect(resolveReachRow(s)!.glow).toBe("none");
  });

  it("uses the brand hue, not the success one, while a program is still running", () => {
    // Nothing to celebrate and nothing to apologise for.
    const s = resolveReachRow(sum({ total: 3, oldestUnreported: goal("a") }))!;
    expect(s.kind).toBe("running");
    expect(s.glow).toBe("warm");
  });

  it("only goes strong when everything is done", () => {
    expect(resolveReachRow(sum({ total: 3, done: 2, waiting: 1, latestDone: goal("a") }))!.glow).toBe("on");
    expect(resolveReachRow(sum({ total: 3, done: 3, latestDone: goal("a") }))!.glow).toBe("strong");
  });

  // ── THE HOLE THIS WAS WRITTEN FOR ───────────────────────────────────────
  it("does not offer the shop to somebody whose goals were all fears", () => {
    // Breaking Thought Traps stores predictions. They close on being answered,
    // none count as done, so every other field is empty while total is 3.
    const s = resolveReachRow(sum({ total: 3, predictions: 3 }))!;
    expect(s.kind).toBe("predictions");
    expect(s.cta).toBeNull();
    expect(s.said).toBe("You named three things you were afraid of");
    // No praise for a fear.
    expect(s.glow).toBe("none");
  });

  it("still treats a deed as a deed when somebody holds both kinds", () => {
    const s = resolveReachRow(
      sum({ total: 6, predictions: 3, done: 2, waiting: 1, latestDone: goal("Call the bank") }),
    )!;
    expect(s.kind).toBe("some_done");
  });

  // Fears never fill, so they get no bead (Reach review R5, 2026-11-29).
  it("strings one bead per deed, never one per fear", () => {
    const s = resolveReachRow(
      sum({ total: 9, predictions: 3, done: 2, waiting: 2, latestDone: goal("Call the bank") }),
    )!;
    expect(s.dots).toEqual({ total: 6, done: 2 });
  });

  it("reaches all done when every deed is done, whatever the fears say", () => {
    const s = resolveReachRow(
      sum({ total: 6, predictions: 3, done: 3, latestDone: goal("Call the bank") }),
    )!;
    expect(s.kind).toBe("all_done");
    expect(s.eyebrow).toBe("ALL THREE");
    expect(s.dots).toEqual({ total: 3, done: 3 });
  });

  // ── THE WORDS ───────────────────────────────────────────────────────────
  it("marks a beginning rather than a fraction", () => {
    const s = resolveReachRow(sum({ total: 3, done: 1, waiting: 2, latestDone: goal("a") }))!;
    expect(s.sub).toBe("The first one is the hardest.");
    expect(s.sub).not.toMatch(/1 of 3|33%/);
  });

  it("leaves the counting to the beads", () => {
    // The row of beads shows how many are done, one filled circle at a time.
    // A sentence that says the same number is the second of two things saying
    // one thing, so every sub-line here carries tone instead: how to feel about
    // them, not how many there are.
    const withBeads = [
      sum({ total: 3, oldestUnreported: goal("a") }),
      sum({ total: 3, waiting: 3, oldestWaiting: goal("a") }),
      sum({ total: 3, done: 1, waiting: 2, latestDone: goal("a") }),
      sum({ total: 3, done: 2, waiting: 1, latestDone: goal("a") }),
      sum({ total: 3, done: 3, latestDone: goal("a") }),
    ];
    // A QUANTITY, not the pronoun. "The first one is the hardest" says nothing
    // about how many there are; "one more" and "two done" do.
    const counts = /\d|\b(two|three|four|five|six|seven|eight|nine|ten)\b|\bone (more|of|left|done|still)\b/i;
    for (const s of withBeads) {
      const r = resolveReachRow(s)!;
      expect(`${r.kind}:${counts.test(r.sub)}`).toBe(`${r.kind}:false`);
    }
  });

  it("says the count in words, never as a ratio or a percentage", () => {
    const all = [
      sum({ total: 3, done: 2, waiting: 1, latestDone: goal("a") }),
      sum({ total: 3, done: 3, latestDone: goal("a") }),
      sum({ total: 6, done: 4, waiting: 2, latestDone: goal("a") }),
    ];
    for (const s of all) {
      const text = `${resolveReachRow(s)!.eyebrow} ${resolveReachRow(s)!.sub}`;
      expect(text).not.toMatch(/\d+\s*(of|\/)\s*\d+|%/);
    }
  });

  it("uses none of the words this feature refuses", () => {
    const banned =
      /complete|progress|achievement|streak|score|percent|well done|goal met/i;
    const all = [
      sum({}),
      sum({ total: 3, oldestUnreported: goal("a") }),
      sum({ total: 3, waiting: 3, oldestWaiting: goal("a") }),
      sum({ total: 3, done: 1, waiting: 2, latestDone: goal("a") }),
      sum({ total: 3, done: 3, latestDone: goal("a") }),
      sum({ total: 3, predictions: 3 }),
    ];
    for (const s of all) {
      const r = resolveReachRow(s)!;
      expect(`${r.eyebrow} ${r.said} ${r.sub} ${r.cta ?? ""}`).not.toMatch(banned);
    }
  });

  it("offers permission, not a nudge, when nothing has been done", () => {
    const s = resolveReachRow(sum({ total: 3, waiting: 3, oldestWaiting: goal("a") }))!;
    expect(s.kind).toBe("none_done");
    expect(s.sub).toBe("No rush. They stay here.");
    // Not "1 of 3 done", which is the same fact told as a shortfall.
    expect(s.sub).not.toMatch(/\d/);
  });

  it("reads correctly for a single goal", () => {
    const s = resolveReachRow(sum({ total: 1, done: 1, latestDone: goal("a") }))!;
    expect(s.eyebrow).toBe("YOU DID IT");
    expect(s.sub).not.toContain("them");
  });

  it("says the same thing whatever the count is", () => {
    // No singular/plural to get wrong any more, because no sub-line counts.
    expect(resolveReachRow(sum({ total: 2, done: 1, waiting: 1, latestDone: goal("a") }))!.sub)
      .toBe("The first one is the hardest.");
    expect(resolveReachRow(sum({ total: 3, done: 2, waiting: 1, latestDone: goal("a") }))!.sub)
      .toBe("They keep. Take your time.");
    expect(resolveReachRow(sum({ total: 9, done: 4, waiting: 5, latestDone: goal("a") }))!.sub)
      .toBe("They keep. Take your time.");
  });

  // ── SHAPE ───────────────────────────────────────────────────────────────
  it("carries a dot per goal so the row can draw the history", () => {
    const s = resolveReachRow(sum({ total: 6, done: 4, waiting: 2, latestDone: goal("a") }))!;
    expect(s.dots).toEqual({ total: 6, done: 4 });
  });

  it("counts in words up to ten and in figures past it", () => {
    expect(countWord(3)).toBe("three");
    expect(countWord(10)).toBe("ten");
    expect(countWord(11)).toBe("11");
  });

  it("has a point past which dots stop being countable", () => {
    // Past it the row draws one bar instead, so the threshold has to sit where
    // a glance still resolves separate beads. Six is the last count that does.
    expect(MAX_DOTS).toBe(6);
  });

  it("still carries the counts past the bead threshold, so the bar can size itself", () => {
    // The bar needs the real numbers. This used to render nothing at all above
    // MAX_DOTS, and dropping the dots here would bring that back.
    const s = resolveReachRow(sum({ total: 9, done: 4, waiting: 5, latestDone: goal("a") }))!;
    expect(s.dots).toEqual({ total: 9, done: 4 });
  });

  it("renders nothing at all before the summary arrives", () => {
    expect(resolveReachRow(null)).toBeNull();
  });

  it("stands down only while the plan card is showing the same plan", () => {
    const due = sum({ total: 3, waiting: 3, oldestWaiting: planned("Tell Sam", "2026-10-30") });
    expect(rowRepeatsPlanCard(due, true)).toBe(true);
    expect(rowRepeatsPlanCard(due, false)).toBe(false);

    const later = sum({ total: 3, waiting: 1, nextPlanned: planned("Tell Sam", "2026-11-03") });
    expect(rowRepeatsPlanCard(later, true)).toBe(false);

    const someDone = sum({ ...due, done: 1, latestDone: goal("Tell Alex") });
    expect(rowRepeatsPlanCard(someDone, true)).toBe(false);
  });
});
