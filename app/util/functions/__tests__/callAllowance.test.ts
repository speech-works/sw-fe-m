import { callBadge, callsLeft, programCallsLine } from "../callAllowance";
import type { ProgramCalls, Wallet } from "../../../api/users";

/** The pill makes a promise the next screen has to keep: a call is waiting. */

const wallet = (w: Partial<Wallet>): Wallet => ({
  balance: 0,
  entitlements: [],
  founderCohort: false,
  ...w,
});

const PACK = "pack-1";
const program = (over: Partial<ProgramCalls> = {}): ProgramCalls => ({
  key: "interview_ready",
  packId: PACK,
  left: 10,
  perRound: 10,
  nextAt: null,
  ...over,
});

describe("callBadge", () => {
  it.each([
    ["the wallet has not loaded", null, null],
    ["an older server without the free-call answer", wallet({}), null],
    ["nothing is waiting", wallet({ freeCallAvailable: false }), null],
    ["the Weekly Call is open", wallet({ freeCallAvailable: true }), "1 CALL"],
    ["one credit", wallet({ balance: 1, freeCallAvailable: false }), "1 CALL"],
    ["credits and an open Weekly Call are added", wallet({ balance: 3, freeCallAvailable: true }), "4 CALLS"],
    [
      "a program's calls are not open calls",
      wallet({ balance: 10, openCalls: 0, programCalls: [program()], freeCallAvailable: false }),
      null,
    ],
  ])("%s", (_name, w, badge) => {
    expect(callBadge(w)).toBe(badge);
  });
});

describe("callsLeft", () => {
  const w = wallet({
    balance: 13,
    openCalls: 3,
    programCalls: [program(), program({ key: "other", packId: "pack-2", left: 0 })],
    freeCallAvailable: true,
  });

  it("a program uses its own calls and the open ones, never the Weekly Call", () => {
    expect(callsLeft(w, PACK)).toBe(13);
    expect(callsLeft(w, "pack-2")).toBe(3);
    expect(callsLeft(w, "not-bought")).toBe(3);
  });

  it("an ordinary call uses the open ones and the Weekly Call", () => {
    expect(callsLeft(w)).toBe(4);
  });

  it("an older server's one number counts everywhere", () => {
    expect(callsLeft(wallet({ balance: 2 }), PACK)).toBe(2);
    expect(callsLeft(wallet({ balance: 2 }))).toBe(2);
  });
});

describe("programCallsLine", () => {
  const now = new Date(2026, 11, 24, 9, 0);
  const line = (over: Partial<ProgramCalls>) =>
    programCallsLine(wallet({ programCalls: [program({ left: 0, ...over })] }), PACK, now);

  it("names the day the new calls open", () => {
    const day = new Date(2027, 0, 9, 9, 0);
    const label = day.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
    expect(line({ nextAt: day.toISOString() })).toBe(
      `You can skip this step.\n10 new calls open on ${label}.`,
    );
  });

  it("names the time when that is today", () => {
    expect(line({ nextAt: new Date(2026, 11, 24, 17, 30).toISOString() })).toMatch(
      /^You can skip this step\.\n10 new calls open today at .*(5:30|17:30)/,
    );
  });

  it("with nothing waiting, says how to get more", () => {
    expect(line({})).toBe(
      "You can skip this step.\nFinish, then start again for 10 new calls.",
    );
  });

  it("without an answer for this program, only lets them go on", () => {
    expect(programCallsLine(null, PACK, now)).toBe("You can skip this step and go on.");
    expect(programCallsLine(wallet({ programCalls: [] }), PACK, now)).toBe("You can skip this step and go on.");
  });
});
