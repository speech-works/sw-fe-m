import { COUNTS_AFTER_MS, leaveQuestion } from "../leaveQuestion";

describe("leaving an unfinished practice", () => {
  it("opened and closed: nothing to save, only stay or leave", () => {
    expect(leaveQuestion(10_000, { name: "recording", done: false })).toEqual({
      canSave: false,
      title: "Leave without saving?",
      message: "Practice for 1 minute or make 1 recording to save it.",
      stay: "Keep practicing",
      leave: "Leave",
    });
    expect(leaveQuestion(COUNTS_AFTER_MS - 1).canSave).toBe(false);
    expect(leaveQuestion(0).message).toBe("Practice for 1 minute to save it.");
  });

  it("after 1 minute, or with something made, it can be saved", () => {
    expect(leaveQuestion(COUNTS_AFTER_MS).canSave).toBe(true);
    expect(leaveQuestion(0, { name: "recording", done: true }).stay).toBe("Save & Finish");
    expect(leaveQuestion(Infinity).canSave).toBe(true);
  });
});
