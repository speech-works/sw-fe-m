import { NEUTRAL_CRISIS_RESOURCE, type CrisisResource } from "../../../api/crisis";
import { callCounts, helplineLine, safetyEndText } from "../callEnding";

jest.mock("../../../api/axiosClient", () => ({ __esModule: true, default: {} }));

const line = (helplineName: string): CrisisResource => ({ countryCode: "X", helplineName, phone: "1", description: "" });

describe("a call that ended", () => {
  const base = { reason: null, agentSpoke: true, safetyTalk: false };

  it("counts as before when there was no safety talk", () => {
    expect(callCounts(base)).toBe(true);
    expect(callCounts({ ...base, agentSpoke: false })).toBe(false);
    expect(callCounts({ ...base, agentSpoke: false, reason: "limit_reached" })).toBe(true);
    for (const reason of ["technical_difficulty", "idle_timeout", "crisis", "dropped"]) {
      expect(callCounts({ ...base, reason })).toBe(false);
    }
  });

  it("a dropped line counts after a safety talk, because nothing is asked then", () => {
    expect(callCounts({ ...base, reason: "dropped", safetyTalk: true })).toBe(true);
    expect(callCounts({ ...base, reason: "technical_difficulty", safetyTalk: true })).toBe(false);
  });

  it("names the helpline of every country in a plain sentence", () => {
    const said = ["988 Lifeline", "9-8-8 Helpline", "Samaritans", "Tele-MANAS", "Lifeline", "1737, Need to talk?"].map((n) =>
      safetyEndText(line(n)).replace("The call has ended. ", ""),
    );
    expect(said).toEqual([
      "Someone at the 988 Lifeline can talk now.",
      "Someone at the 9-8-8 Helpline can talk now.",
      "Someone at Samaritans can talk now.",
      "Someone at Tele-MANAS can talk now.",
      "Someone at Lifeline can talk now.",
      "Someone at 1737 can talk now.",
    ]);
    expect(safetyEndText(NEUTRAL_CRISIS_RESOURCE)).toBe("The call has ended. You can find someone to talk to near you.");
  });

  // The descriptions are the server's (CrisisResources.ts).
  it("says who answers and how to reach them, without the emergency part", () => {
    const say = (helplineName: string, description: string) =>
      helplineLine({ countryCode: "X", helplineName, phone: "1", description, emergencyNumber: "2" });
    expect(say("988 Lifeline", "Call or text 988, free, 24/7.")).toBe("988 Lifeline. Call or text 988, free, 24/7.");
    expect(say("Samaritans", "Call 116 123, free from any phone, 24/7. If a life is at risk, call 999 or 112.")).toBe(
      "Samaritans. Call 116 123, free from any phone, 24/7.",
    );
    expect(say("1737, Need to talk?", "Call or text 1737, free, 24/7. If someone is in immediate danger, call 111.")).toBe(
      "1737. Call or text 1737, free, 24/7.",
    );
    expect(
      say("Tele-MANAS", "Govt. of India 24/7 tele-mental-health helpline, free, multilingual. Also reachable at 1-800-891-4416."),
    ).toBe("Tele-MANAS. Govt. of India 24/7 tele-mental-health helpline, free, multilingual.");
  });

  it("keeps every word when there is no number to call", () => {
    expect(helplineLine(NEUTRAL_CRISIS_RESOURCE)).toBe(NEUTRAL_CRISIS_RESOURCE.description);
  });
});
