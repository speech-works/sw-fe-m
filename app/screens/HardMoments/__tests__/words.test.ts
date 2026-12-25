import { FEARS, KINDS, fearText, momentName, nearLine } from "../words";
import { OWN_CALL_ID } from "../../../constants/ownCall";

describe("hard moment words", () => {
  it("names a call in the person's own words, everything else in ours", () => {
    expect(momentName({ kind: "CALL", callText: "My dentist, to move my visit" })).toBe("My dentist, to move my visit");
    expect(momentName({ kind: "CALL", callText: null })).toBe("Your phone call");
    for (const { key } of KINDS) expect(momentName({ kind: key, callText: null })).toMatch(/^Your \w/);
  });

  it("says the day on the Home line", () => {
    expect(nearLine({ kind: "INTERVIEW" }, false)).toBe("INTERVIEW TOMORROW");
    expect(nearLine({ kind: "OTHER" }, true)).toBe("YOUR PLAN TODAY");
  });

  it("shows the picked fear, or their own words", () => {
    expect(fearText({ fear: "LAUGH", fearText: null })).toBe("They will laugh");
    expect(fearText({ fear: "OWN", fearText: "I will freeze" })).toBe("I will freeze");
    expect(fearText({ fear: null, fearText: null })).toBe("");
    // "I will stutter" is never offered as a fear.
    for (const { label } of FEARS) expect(label).not.toMatch(/stutter|stammer/i);
  });

  it("keeps the server's id for the own call", () => {
    expect(OWN_CALL_ID).toBe("50000000-0000-4000-8000-000000001030");
  });
});
