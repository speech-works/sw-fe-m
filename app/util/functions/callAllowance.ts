import type { Wallet } from "../../api/users";

/**
 * Calls that can start right now. A program (`packId`) uses its own calls and
 * then the open ones, and never the Weekly Call. Anywhere else the open ones
 * and the Weekly Call count, and a program's calls do not.
 */
export function callsLeft(
  wallet: Pick<Wallet, "balance" | "openCalls" | "programCalls" | "freeCallAvailable">,
  packId?: string | null,
): number {
  // An older server sends one number for all of them.
  const open = wallet.openCalls ?? wallet.balance;
  if (!packId) return open + (wallet.freeCallAvailable ? 1 : 0);
  return open + (wallet.programCalls?.find((p) => p.packId === packId)?.left ?? 0);
}

/** The pill on the call card, or null when none is waiting. It never says "0". */
export function callBadge(wallet: Wallet | null): string | null {
  if (!wallet) return null;
  const calls = callsLeft(wallet);
  return calls > 0 ? `${calls} CALL${calls === 1 ? "" : "S"}` : null;
}

/** "Fri, 9 Jan", or the time when it is still today. */
function openingLabel(iso: string, now: Date): string {
  const at = new Date(iso);
  return at.toDateString() === now.toDateString()
    ? `today at ${at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
    : `on ${at.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`;
}

/** What a program says when its calls are used up. */
export function programCallsLine(
  wallet: Pick<Wallet, "programCalls"> | null,
  packId: string,
  now = new Date(),
): string {
  const calls = wallet?.programCalls?.find((p) => p.packId === packId);
  if (!calls) return "You can skip this step and go on.";
  return calls.nextAt
    ? `You can skip this step.\n${calls.perRound} new calls open ${openingLabel(calls.nextAt, now)}.`
    : `You can skip this step.\nFinish, then start again for ${calls.perRound} new calls.`;
}

/**
 * ===========================================================================
 * "NO CALLS" BEFORE "CONNECT HEADPHONES" (H1, founder, 9 Nov 2026)
 * ---------------------------------------------------------------------------
 * The 402 NO_CREDITS comes from starting the activity, which runs after the
 * headphones gate. Starting it earlier is not an option, because that start
 * SPENDS the call, and being blocked for want of headphones must never spend
 * one.
 *
 * So the call screen reads the wallet fresh at the tap and, only when it is
 * CERTAIN no call can start, says so before the gate. The server decides
 * (practiceActivity.service.ts startActivity). Anything missing or unsure
 * answers "proceed": the 402 is still the source of truth.
 * ===========================================================================
 */
export type CallPrecheck = "no_calls" | "proceed";

export function precheckCallAllowance(input: {
  wallet:
    | Pick<Wallet, "balance" | "openCalls" | "programCalls" | "freeCallAvailable">
    | null
    | undefined;
  /** The program this call belongs to, if any. */
  packId?: string | null;
  /** The user's role from GET /users/me, or undefined when not known. */
  role: string | null | undefined;
}): CallPrecheck {
  const { wallet, packId, role } = input;
  if (!wallet || typeof wallet.balance !== "number") return "proceed";
  if (callsLeft(wallet, packId) !== 0) return "proceed";
  // A reviewer may have a free review call the app cannot see.
  if (role === "reviewer") return "proceed";
  // In a program only a KNOWN non-reviewer is certain.
  if (packId) return role ? "no_calls" : "proceed";
  return wallet.freeCallAvailable === false ? "no_calls" : "proceed";
}

/** How long the call button waits for an answer before it gives up. */
export const CALL_PRECHECK_TIMEOUT_MS = 3000;

/** The answer, or null on any error or timeout. */
export async function within<T>(
  read: () => Promise<T>,
  timeoutMs: number = CALL_PRECHECK_TIMEOUT_MS,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      read(),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Run a screen's pre-check before the call gate. True means "stop here, the
 * screen answered the tap". A missing pre-check, or one that throws, is false:
 * the call goes on exactly as without it.
 */
export async function runBeforeCallGate(
  before: (() => Promise<boolean>) | null | undefined,
): Promise<boolean> {
  if (!before) return false;
  try {
    return (await before()) === true;
  } catch (error) {
    console.warn("[CallGate] pre-check failed, continuing:", error);
    return false;
  }
}
