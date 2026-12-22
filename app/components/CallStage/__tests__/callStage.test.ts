import catalog from "../../KitAvatar/kit/catalog.json";
import { callProblem } from "../../../util/callProblem";
import { callerLook } from "../callerLooks";
import { VoiceTimer, bigButton, clock, stagePhase } from "../phase";
import { barsPath, wordsPath } from "../shapes";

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

describe("one button, two jobs", () => {
  const turn = { mine: true, spoke: false, takeYourTime: true, canHelp: true };

  it("helps until the user speaks, then hands the turn back", () => {
    expect(bigButton(turn)).toBe("help");
    expect(bigButton({ ...turn, spoke: true })).toBe("pass");
    
  });

  it("only helps when a pause ends the turn", () => {
    const pause = { ...turn, takeYourTime: false };
    expect(bigButton(pause)).toBe("help");
    expect(bigButton({ ...pause, spoke: true })).toBeNull();
  });

  it("works as before with a server that cannot help", () => {
    expect(bigButton({ ...turn, canHelp: false })).toBe("pass");
    expect(bigButton({ ...turn, canHelp: false, takeYourTime: false })).toBeNull();
  });

  it("is there only on the user's turn, so it is never seen and dead", () => {
    for (const spoke of [true, false])
      for (const takeYourTime of [true, false])
        for (const canHelp of [true, false]) {
          expect(bigButton({ mine: false, spoke, takeYourTime, canHelp })).toBeNull();
          // With "Take your time" only a tap ends the turn, so there is always a button.
          if (takeYourTime) expect(bigButton({ mine: true, spoke, takeYourTime, canHelp })).not.toBeNull();
        }
  });

  it("gives the turn away from the tap on, and only then", () => {
    expect(stagePhase({ ...on, state: "user_listening", waiting: true })).toBe("think");
    expect(stagePhase({ ...on, state: "agent_preparing", waiting: true })).toBe("think");
    expect(stagePhase({ ...on, state: "agent_playing", waiting: true })).toBe("them");
    expect(stagePhase({ ...on, state: "ending", waiting: true })).toBe("end");
  });

  it("knows a voice from a cough", () => {
    const run = (loudMs: [number, number][]) => {
      const voice = new VoiceTimer();
      let heard = false;
      for (let now = 1000; now < 5000; now += 50) {
        heard = voice.heard(loudMs.some(([from, to]) => now >= from && now < to), now);
      }
      return heard;
    };
    expect(run([])).toBe(false);
    expect(run([[1000, 1300]])).toBe(false);
    expect(run([[1000, 1300], [2500, 2800], [4000, 4300]])).toBe(false);
    expect(run([[1000, 1600]])).toBe(true);
    // Short repeated sounds, close together, are someone starting a word.
    expect(run([[1000, 1150], [1300, 1450], [1600, 1750]])).toBe(true);
  });
});

describe("the words in the button", () => {
  const numbers = (path: string) => (path.match(/-?[\d.]+/g) ?? []).map(Number);

  it("stay inside their box, however loud", () => {
    for (let t = 0; t < 30; t += 0.7)
      for (const voice of [0, 0.5, 1])
        for (const soft of [0, 0.5, 1.1]) {
          const all = numbers(wordsPath(88, 67, soft, t, voice)); // 67: the widest nudge
          expect(all.every((n) => n > 0 && n < 176)).toBe(true);
        }
  });

  it("move with a voice, and hold still when it stops", () => {
    expect(barsPath(88, 1, 0.8, 1)).not.toBe(barsPath(88, 1.1, 0.8, 1));
    expect(barsPath(88, 1, 0, 1)).toBe(barsPath(88, 9, 0, 1));
    expect(barsPath(88, 1, 0, 0)).not.toBe(barsPath(88, 1, 0, 1));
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
