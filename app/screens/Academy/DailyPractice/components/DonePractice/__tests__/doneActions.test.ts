import { doneActions, type DoneState } from "../doneActions";

const base: DoneState = {
  isAborted: false, inProgram: false, fromMoodCheck: false, hasOnDone: false,
  hasBuddy: false, canShare: true, hasShared: false, hasReminder: false,
};
const at = (s: Partial<DoneState>) => doneActions({ ...base, ...s });

describe("the buttons on the practice ending", () => {
  it.each<[string, Partial<DoneState>, ReturnType<typeof doneActions>]>([
    ["new user", {}, { main: "explore", extras: ["invite", "reminder"] }],
    ["no buddy, reminder set", { hasReminder: true }, { main: "explore", extras: ["invite"] }],
    ["has a buddy", { hasBuddy: true }, { main: "explore", extras: ["share", "reminder"] }],
    ["has a buddy and a reminder", { hasBuddy: true, hasReminder: true }, { main: "explore", extras: ["share"] }],
    ["already shared", { hasBuddy: true, hasShared: true }, { main: "explore", extras: ["reminder"] }],
    ["shared, reminder set", { hasBuddy: true, hasShared: true, hasReminder: true }, { main: "explore", extras: [] }],
    ["buddy, nothing to share", { hasBuddy: true, canShare: false }, { main: "explore", extras: ["reminder"] }],
    ["buddy not known yet", { hasBuddy: null }, { main: "explore", extras: ["wait", "reminder"] }],
    ["ended early", { isAborted: true }, { main: "explore", extras: ["reminder"] }],
    ["ended early, reminder set", { isAborted: true, hasBuddy: true, hasReminder: true }, { main: "explore", extras: [] }],
    ["opened by a screen that says where to go", { hasOnDone: true }, { main: "done", extras: ["invite", "reminder"] }],
    ["mood check", { fromMoodCheck: true, hasBuddy: true }, { main: "home", extras: ["explore"] }],
    ["program step", { inProgram: true, hasOnDone: true, hasBuddy: true }, { main: "day", extras: [] }],
    ["program step ended early", { inProgram: true, isAborted: true }, { main: "day", extras: [] }],
  ])("%s", (_name, s, want) => expect(at(s)).toEqual(want));

  it("never shows a button twice, and at most three", () => {
    const b = [true, false];
    for (const isAborted of b) for (const inProgram of b) for (const fromMoodCheck of b) for (const hasOnDone of b)
      for (const hasBuddy of [true, false, null]) for (const canShare of b) for (const hasShared of b) for (const hasReminder of b) {
        const { main, extras } = doneActions({ isAborted, inProgram, fromMoodCheck, hasOnDone, hasBuddy, canShare, hasShared, hasReminder });
        const all = [main, ...extras];
        expect(new Set(all).size).toBe(all.length);
        expect(all.length).toBeLessThanOrEqual(3);
      }
  });
});
