/**
 * H1 (founder, 9 Nov 2026): with no calls left, "No calls left" comes BEFORE
 * "Connect headphones to take this call". Only when it is certain; any doubt
 * keeps today's flow, where the 402 NO_CREDITS stays the source of truth.
 */
import {
  CALL_PRECHECK_TIMEOUT_MS,
  precheckCallAllowance,
  runBeforeCallGate,
  within,
} from "../callAllowance";
import type { Wallet } from "../../../api/users";

const PACK = "pack-1";

const wallet = (over: Partial<Wallet> = {}): Wallet => ({
  balance: 0,
  entitlements: [],
  founderCohort: false,
  freeCallAvailable: false,
  nextFreeCallAt: "2026-11-12T10:00:00.000Z",
  ...over,
});

/**
 * The widget's order, as startCall runs it: the pre-check, then the
 * headphones/volume gate. Records what was reached.
 */
async function tapCall(before: (() => Promise<boolean>) | undefined) {
  const reached: string[] = [];
  if (await runBeforeCallGate(before)) {
    reached.push("stopped");
    return reached;
  }
  reached.push("headphones_gate");
  return reached;
}

/** What the call screen passes (PhoneCall handleBeforeCallGate), with fakes. */
const screenPrecheck =
  (read: () => Promise<Wallet>, packId: string | undefined, role: string | undefined, sheet: jest.Mock) =>
  async () => {
    const w = await within(read, 50);
    if (precheckCallAllowance({ wallet: w, packId, role }) !== "no_calls") return false;
    sheet();
    return true;
  };

beforeEach(() => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("precheckCallAllowance", () => {
  it("0 credits and no weekly free call: no calls", () => {
    expect(precheckCallAllowance({ wallet: wallet(), role: "user" })).toBe("no_calls");
    // Role is not needed for a library call.
    expect(precheckCallAllowance({ wallet: wallet(), role: undefined })).toBe("no_calls");
  });

  it("0 credits but the weekly free call is ready (library call): today's flow", () => {
    expect(
      precheckCallAllowance({
        wallet: wallet({ freeCallAvailable: true, nextFreeCallAt: null }),
        role: "user",
      }),
    ).toBe("proceed");
  });

  it("credits left: today's flow", () => {
    expect(precheckCallAllowance({ wallet: wallet({ balance: 2 }), role: "user" })).toBe("proceed");
    expect(precheckCallAllowance({ wallet: wallet({ balance: 1 }), packId: PACK, role: "user" })).toBe("proceed");
  });

  it("a program call: no calls only for a known non-reviewer", () => {
    // The weekly free call never runs a program's own call.
    const free = wallet({ freeCallAvailable: true, nextFreeCallAt: null });
    expect(precheckCallAllowance({ wallet: free, packId: PACK, role: "user" })).toBe("no_calls");
    expect(precheckCallAllowance({ wallet: wallet(), packId: PACK, role: "admin" })).toBe("no_calls");
  });

  it("a program call by a reviewer: today's flow (free review calls)", () => {
    expect(precheckCallAllowance({ wallet: wallet(), packId: PACK, role: "reviewer" })).toBe("proceed");
    expect(precheckCallAllowance({ wallet: wallet(), role: "reviewer" })).toBe("proceed");
  });

  it("a program call with the role unknown: today's flow", () => {
    expect(precheckCallAllowance({ wallet: wallet(), packId: PACK, role: undefined })).toBe("proceed");
    expect(precheckCallAllowance({ wallet: wallet(), packId: PACK, role: null })).toBe("proceed");
    expect(precheckCallAllowance({ wallet: wallet(), packId: PACK, role: "" })).toBe("proceed");
  });

  it("a program's own calls start only that program's call", () => {
    const own = wallet({
      balance: 3,
      openCalls: 0,
      programCalls: [{ key: "interview_ready", packId: PACK, left: 3, perRound: 10, nextAt: null }],
    });
    expect(precheckCallAllowance({ wallet: own, packId: PACK, role: "user" })).toBe("proceed");
    expect(precheckCallAllowance({ wallet: own, packId: "other", role: "user" })).toBe("no_calls");
    expect(precheckCallAllowance({ wallet: own, role: "user" })).toBe("no_calls");
  });

  it("a missing wallet or missing field: today's flow", () => {
    expect(precheckCallAllowance({ wallet: null, role: "user" })).toBe("proceed");
    // An older server without freeCallAvailable.
    expect(
      precheckCallAllowance({
        wallet: { balance: 0 } as Wallet,
        role: "user",
      }),
    ).toBe("proceed");
  });
});

describe("within", () => {
  it("answers the wallet when it comes in time", async () => {
    expect(await within(async () => wallet({ balance: 3 }), 50)).toMatchObject({ balance: 3 });
  });

  it("answers null on an error or a timeout", async () => {
    expect(await within(async () => Promise.reject(new Error("offline")), 50)).toBeNull();
    expect(await within(() => new Promise<Wallet>(() => {}), 20)).toBeNull();
    expect(CALL_PRECHECK_TIMEOUT_MS).toBe(3000);
  });
});

describe("the tap: pre-check, then the headphones gate", () => {
  it("0 credits + no weekly free call: the sheet, and the headphones gate is not reached", async () => {
    const sheet = jest.fn();
    expect(await tapCall(screenPrecheck(async () => wallet(), undefined, "user", sheet))).toEqual(["stopped"]);
    expect(sheet).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["weekly free call ready", wallet({ freeCallAvailable: true, nextFreeCallAt: null }), undefined, "user"],
    ["credits left", wallet({ balance: 1 }), undefined, "user"],
    ["program call by a reviewer", wallet(), PACK, "reviewer"],
    ["program call, role unknown", wallet(), PACK, undefined],
  ] as const)("%s: today's flow (headphones gate reached, no sheet)", async (_n, w, packId, role) => {
    const sheet = jest.fn();
    expect(await tapCall(screenPrecheck(async () => w, packId, role, sheet))).toEqual(["headphones_gate"]);
    expect(sheet).not.toHaveBeenCalled();
  });

  it("wallet error or timeout: today's flow", async () => {
    const sheet = jest.fn();
    expect(
      await tapCall(screenPrecheck(() => Promise.reject(new Error("offline")), undefined, "user", sheet)),
    ).toEqual(["headphones_gate"]);
    expect(await tapCall(screenPrecheck(() => new Promise<Wallet>(() => {}), undefined, "user", sheet))).toEqual([
      "headphones_gate",
    ]);
    expect(sheet).not.toHaveBeenCalled();
  });

  it("no pre-check, or one that throws: today's flow", async () => {
    expect(await tapCall(undefined)).toEqual(["headphones_gate"]);
    expect(
      await tapCall(async () => {
        throw new Error("boom");
      }),
    ).toEqual(["headphones_gate"]);
  });
});
