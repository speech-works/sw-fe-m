import {
  MOMENTS,
  START_KEYS,
  START_QUESTIONS,
  VOICE_OPTIONS,
  answeredCount,
  firstCallFor,
  nextQuestion,
  programFor,
} from "../startQuestions";
import { BUNDLED_COVER_KEYS } from "../../util/packs/programCover";

const keys = (list: { key: string }[]) => list.map((o) => o.key);
const at = (where: string[]) => firstCallFor({ [START_KEYS.WHERE]: where });

describe("start questions", () => {
  // The server refuses any other key. sw-be-2 pins the same lists in startAnswers.test.ts: change both.
  it("sends only what the server knows", () => {
    expect(START_QUESTIONS.map((q) => keys(q.options))).toEqual([
      ["CALLS", "SHOPS", "WORK", "INTERVIEWS", "DATES", "TELLING", "GROUP"],
      ["INTERVIEW", "HARD_TALK", "DATE", "TELLING", "NOTHING"],
      ["FEAR", "STUCK", "AFTER", "SWAP", "NOT_SURE"],
    ]);
    expect(keys(MOMENTS)).toEqual(["WAKE", "LUNCH", "HOME", "BED"]);
    expect(keys(VOICE_OPTIONS)).toEqual(["TOO_HARD", "WANT_TO_TRY", "OK", "HELPING"]);
  });

  it("names the call the server will give first", () => {
    expect(at(["CALLS"])).toBe("Ask for store hours");
    expect(at(["SHOPS"])).toBe("Ask for store hours");
    expect(at(["DATES"])).toBe("Check on a friend");
    expect(at(["INTERVIEWS"])).toBe("Make a dinner reservation");
    expect(at(["WORK"])).toBe("Report a lost item");
    expect(at(["TELLING", "GROUP"])).toBe("Ask for store hours");
    // Several places: the server's order decides, not the order they tapped.
    expect(at(["WORK", "INTERVIEWS", "DATES"])).toBe("Check on a friend");
    expect(at(["GROUP", "WORK"])).toBe("Report a lost item");
  });

  it("shows one program: what is coming up, else what is hardest, else none", () => {
    const show = (soon: string, hardest: string) =>
      programFor({ [START_KEYS.SOON]: soon, [START_KEYS.HARDEST]: hardest })?.catalogKey ?? null;
    expect(show("INTERVIEW", "FEAR")).toBe("interview_ready");
    expect(show("NOTHING", "FEAR")).toBe("panic_button");
    expect(show("NOTHING", "NOT_SURE")).toBeNull();
  });

  it("every answer leads to a program with a cover, or to none on purpose", () => {
    for (const q of START_QUESTIONS.slice(1))
      for (const o of q.options) {
        const program = programFor({ [q.key]: o.key });
        if (["NOTHING", "NOT_SURE"].includes(o.key)) expect(program).toBeNull();
        else expect(BUNDLED_COVER_KEYS).toContain(program?.catalogKey);
      }
  });

  it("goes on at the first question without an answer", () => {
    expect(nextQuestion({})?.id).toBe("where");
    expect(nextQuestion({ [START_KEYS.WHERE]: [] })?.id).toBe("where");
    expect(nextQuestion({ [START_KEYS.WHERE]: ["CALLS"] })?.id).toBe("soon");
    const all = { [START_KEYS.WHERE]: ["CALLS"], [START_KEYS.SOON]: "NOTHING", [START_KEYS.HARDEST]: "FEAR" };
    expect(nextQuestion(all)).toBeNull();
    expect(answeredCount(all)).toBe(3);
  });
});
