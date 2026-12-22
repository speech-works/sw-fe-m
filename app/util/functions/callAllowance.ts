import type { Wallet } from "../../api/users";

/**
 * The pill on the call card, or null when there is nothing good to claim. It
 * says "there is one waiting", never "there isn't". An open Weekly Call and
 * credits are one number: the call started next takes the Weekly Call first.
 */
export function callBadge(wallet: Wallet | null): string | null {
  if (!wallet) return null;
  const calls = wallet.balance + (wallet.freeCallAvailable ? 1 : 0);
  return calls > 0 ? `${calls} CALL${calls === 1 ? "" : "S"}` : null;
}

/**
 * ===========================================================================
 * "OUT OF CALLS" BEFORE "CONNECT HEADPHONES" (H1, founder, 9 Nov 2026)
 * ---------------------------------------------------------------------------
 * With no calls left, the call button used to ask for headphones first and
 * only then say "Out of calls": the 402 NO_CREDITS comes from starting the
 * activity, which runs after the headphones gate. Starting it earlier is not
 * an option, because that start SPENDS the call (a credit or the Weekly
 * Call), and being blocked for want of headphones must never
 * spend one.
 *
 * So the call screen reads the wallet fresh at the tap and, only when it is
 * CERTAIN no call can start, shows the "Out of calls" sheet before the gate.
 * The server's start gate (practiceActivity.service.ts startActivity) decides,
 * in order: a reviewer's free review call (program calls only), the open
 * Weekly Call, which a program's own call never gets, then a credit
 * (membership calls are credits too). Hence "certain" is:
 *   balance === 0, and
 *     - a program call by a user whose role is known and is not "reviewer", or
 *     - a library call with freeCallAvailable === false (not a reviewer).
 * Anything missing or unsure answers "proceed": today's flow exactly, with the
 * 402 still the source of truth.
 * ===========================================================================
 */
export type CallPrecheck = "no_calls" | "proceed";

export function precheckCallAllowance(input: {
  wallet: Pick<Wallet, "balance" | "freeCallAvailable"> | null | undefined;
  inProgram: boolean;
  /** The user's role from GET /users/me, or undefined when not known. */
  role: string | null | undefined;
}): CallPrecheck {
  const { wallet, inProgram, role } = input;
  if (!wallet || typeof wallet.balance !== "number") return "proceed";
  if (wallet.balance !== 0) return "proceed";
  // A reviewer may have a free review call the app cannot see.
  if (role === "reviewer") return "proceed";
  if (inProgram) {
    // A program call never runs as the weekly free call, but a reviewer's
    // can be free: only a KNOWN non-reviewer role is certain.
    return typeof role === "string" && role.length > 0 ? "no_calls" : "proceed";
  }
  return wallet.freeCallAvailable === false ? "no_calls" : "proceed";
}

/** How long the pre-check waits for the wallet before it gives up. */
export const CALL_PRECHECK_TIMEOUT_MS = 3000;

/**
 * Read the wallet with a time limit. Null on any error or timeout, which the
 * pre-check treats as "proceed".
 */
export async function walletWithin(
  read: () => Promise<Wallet>,
  timeoutMs: number = CALL_PRECHECK_TIMEOUT_MS,
): Promise<Wallet | null> {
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
