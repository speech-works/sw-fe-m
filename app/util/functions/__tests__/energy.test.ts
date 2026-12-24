import { energyNow, isOutOfEnergy, nextPracticeText } from "../energy";

const MIN = 60_000;
const NOW = new Date(2026, 11, 24, 16, 0).getTime();
/** As GET /users/me sends it: 35 points, 7 a practice, 1 back every 41 minutes. */
const user = (currentStamina: number, minutesAgo = 0, extra = {}) => ({
  currentStamina,
  lastStaminaUpdate: new Date(NOW - minutesAgo * MIN).toISOString(),
  maxStaminaCap: 35,
  staminaRegenRateMs: 41 * MIN,
  practiceStaminaCost: 7,
  ...extra,
});

describe("energyNow", () => {
  it("a full bar is five practices, and nothing is on its way", () => {
    expect(energyNow(user(35), NOW)).toEqual({ percent: 100, practices: 5, full: 5, next: 0, nextAt: null });
  });

  it("each practice takes a fifth of the ring", () => {
    expect([28, 21, 14, 7, 0].map((points) => energyNow(user(points), NOW)?.percent)).toEqual([80, 60, 40, 20, 0]);
  });

  it("empty: the next practice is 4 h 47 min away", () => {
    const energy = energyNow(user(0), NOW)!;
    expect(energy.practices).toBe(0);
    expect(energy.next).toBe(0);
    expect(energy.nextAt).toEqual(new Date(NOW + (4 * 60 + 47) * MIN));
  });

  it("the time of the next practice does not move while they wait", () => {
    const at = energyNow(user(0), NOW)!.nextAt;
    for (const later of [1, 41, 100, 286]) {
      expect(energyNow(user(0), NOW + later * MIN)!.nextAt).toEqual(at);
    }
    expect(energyNow(user(0), NOW + 100 * MIN)!.next).toBeCloseTo(100 / 287, 5);
  });

  it("never offers a practice early: the count changes at that minute, not before", () => {
    expect(energyNow(user(0), NOW + 287 * MIN - 1)!.practices).toBe(0);
    expect(energyNow(user(0), NOW + 287 * MIN)!.practices).toBe(1);
  });

  it("fills up and stops at full", () => {
    expect(energyNow(user(0, 5000), NOW)).toMatchObject({ percent: 100, practices: 5, nextAt: null });
  });

  it("a phone clock that is behind takes nothing away", () => {
    expect(energyNow(user(14, -30), NOW)).toMatchObject({ practices: 2, percent: 40 });
  });

  it("says nothing until the server has said it all", () => {
    expect(energyNow(null, NOW)).toBeNull();
    expect(energyNow({}, NOW)).toBeNull();
    expect(energyNow(user(14, 0, { maxStaminaCap: undefined }), NOW)).toBeNull();
  });

  it("a time this phone cannot read counts as just now", () => {
    expect(energyNow(user(14, 0, { lastStaminaUpdate: "yesterday-ish" }), NOW)?.practices).toBe(2);
  });
});

describe("nextPracticeText", () => {
  const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m);
  it("is a clock time, and says so when it is tomorrow", () => {
    const today = nextPracticeText(at(24, 21, 40), at(24, 16, 53));
    expect(today.label).toBe("Next practice");
    expect(today.time).toMatch(/^9:40\sPM$/);
    const tomorrow = nextPracticeText(at(25, 2, 10), at(24, 21, 23));
    expect(tomorrow.label).toBe("Next practice tomorrow");
    expect(tomorrow.time).toMatch(/^2:10\sAM$/);
  });
});

it("knows the server's refusal from any other error", () => {
  expect(isOutOfEnergy({ response: { data: { errorCode: "INSUFFICIENT_STAMINA" } } })).toBe(true);
  expect(isOutOfEnergy({ response: { data: { errorCode: "NO_CREDITS" } } })).toBe(false);
  expect(isOutOfEnergy(new Error("offline"))).toBe(false);
  expect(isOutOfEnergy(undefined)).toBe(false);
});
