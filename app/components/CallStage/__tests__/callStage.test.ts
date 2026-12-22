import catalog from "../../KitAvatar/kit/catalog.json";
import { callProblem } from "../../../util/callProblem";
import { callerLook } from "../callerLooks";
import { clock, stagePhase } from "../phase";

const on = { isCalling: true, isConnecting: false, pickedUp: true };

describe("what the calling screen shows", () => {
  it("before a call it is ready, whatever the last call left behind", () => {
    for (const state of ["connecting", "ending", "agent_playing"] as const) {
      expect(stagePhase({ state, isCalling: false, isConnecting: false, pickedUp: false })).toBe("ready");
    }
  });

  it("rings from the tap until they greet, and never says it is your turn before that", () => {
    expect(stagePhase({ state: "ending", isCalling: false, isConnecting: true, pickedUp: false })).toBe("dial");
    for (const state of ["connecting", "user_listening", "agent_preparing"] as const) {
      expect(stagePhase({ ...on, state, pickedUp: false })).toBe("dial");
    }
    expect(stagePhase({ ...on, state: "agent_playing", pickedUp: false })).toBe("them");
  });

  it("follows the turn", () => {
    expect(stagePhase({ ...on, state: "user_listening" })).toBe("me");
    expect(stagePhase({ ...on, state: "interrupting" })).toBe("me");
    expect(stagePhase({ ...on, state: "agent_preparing" })).toBe("think");
    expect(stagePhase({ ...on, state: "ending" })).toBe("end");
    expect(stagePhase({ ...on, state: "technical_difficulty", pickedUp: false })).toBe("end");
  });

  it("the time left never goes below zero", () => {
    expect([clock(720), clock(65.9), clock(5), clock(-3)]).toEqual(["12:00", "1:05", "0:05", "0:00"]);
  });
});

describe("a call that did not start", () => {
  it("says so in plain words, and stays quiet for normal steps", () => {
    expect(callProblem("Connection timed out")).toContain("did not connect");
    expect(callProblem("Mic error: x")).toContain("microphone");
    for (const step of ["Calling...", "Thinking...", "", "Press to start call", "Failed to start activity"]) {
      expect(callProblem(step)).toBeNull();
    }
  });
});

describe("how callers look", () => {
  const parts = catalog.parts as Record<string, unknown>;
  const aliases = (catalog.aliases ?? {}) as Record<string, unknown>;
  const names = [
    "Alex", "Ana", "Ananya", "Anna", "Arun", "Ben", "Casey", "Chris", "CineBot", "Claire", "David", "Dispatch",
    "Emily", "Hannah", "Jamie", "Jordan", "Kai", "Lee", "Leo", "Marcus", "Maria", "Maya", "Meera", "Mike",
    "Ms. Chen", "Noor", "Omar", "Pat", "Priya", "Riya", "Sam", "Sarah", "Sofia", "Taylor", "Theo", "Somebody new", "",
  ];

  it("is built only from parts the kit has", () => {
    for (const name of names) {
      for (const id of Object.values(callerLook(name, "Customer Support").parts)) {
        if (id) expect([id, id in parts || id in aliases]).toEqual([id, true]);
      }
    }
  });

  it("is the same person every time, and the job adds to them", () => {
    expect(callerLook("Somebody new")).toEqual(callerLook("somebody new "));
    expect(callerLook("Alex", "Pizza Staff").parts.headgear).toBe("headgear.visor");
    expect(callerLook("Alex", "A friend").parts.headgear).toBeNull();
    expect(callerLook("Alex", "Pizza Staff").parts.hair).toBe(callerLook("Alex", "A friend").parts.hair);
  });
});
