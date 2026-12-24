import type { User } from "../../api/users";

/** Where somebody's energy stands. All of it is drawn, none of it decides: the server does. */
export interface Energy {
  /** 0 to 100, for the ring. */
  percent: number;
  /** Practices they can start now. */
  practices: number;
  /** Practices in a full bar. */
  full: number;
  /** How far the next practice has come back, 0 to 1. 0 when the bar is full. */
  next: number;
  /** When the next practice is back. Null when the bar is full. */
  nextAt: Date | null;
}

type EnergyFields = Pick<
  User,
  "currentStamina" | "lastStaminaUpdate" | "maxStaminaCap" | "staminaRegenRateMs" | "practiceStaminaCost"
>;

/**
 * The energy at this moment, from the last answer of GET /users/me plus the
 * time since. Null until the server has said everything it takes: a guess here
 * would promise a practice the server then refuses.
 */
export function energyNow(user: EnergyFields | null | undefined, nowMs: number): Energy | null {
  const max = user?.maxStaminaCap;
  const cost = user?.practiceStaminaCost;
  const perPoint = user?.staminaRegenRateMs;
  if (!user || typeof user.currentStamina !== "number" || !max || !cost || !perPoint) return null;

  const from = user.lastStaminaUpdate ? new Date(user.lastStaminaUpdate).getTime() : NaN;
  const passed = Number.isNaN(from) ? 0 : Math.max(0, nowMs - from);
  const points = Math.min(max, user.currentStamina + Math.floor(passed / perPoint));
  const practices = Math.floor(points / cost);
  const full = Math.floor(max / cost);
  const share = { percent: Math.round((points / max) * 100), practices, full };
  if (points >= max) return { ...share, next: 0, nextAt: null };

  const intoPoint = passed % perPoint;
  const missing = (practices + 1) * cost - points;
  return {
    ...share,
    next: 1 - (missing - intoPoint / perPoint) / cost,
    nextAt: new Date(nowMs + missing * perPoint - intoPoint),
  };
}

/** The day goes in the small line, so the big one is always just a time. A practice is never further away than tomorrow. */
export function nextPracticeText(at: Date, now: Date): { label: string; time: string } {
  return {
    label: at.toDateString() === now.toDateString() ? "Next practice" : "Next practice tomorrow",
    time: at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
  };
}

/** The server refused a practice because there is no energy left. EnergySheet says so. */
export const isOutOfEnergy = (error: any): boolean =>
  error?.response?.data?.errorCode === "INSUFFICIENT_STAMINA";
