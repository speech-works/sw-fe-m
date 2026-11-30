/**
 * Plays a stage's effect again and again (a looping loader), with every turn taking real time.
 *
 * Why this exists (2026-11-30, Galaxy S22): the loop used to be `do { await stage.fire() } while (loop)`. fire() comes back
 * AT ONCE when the stage has no effect yet, and that is the normal state for a moment after the screen set the effect: the
 * stage still holds the old fire() until React draws it again. React can only draw between tasks, and a loop of promises
 * that settle at once never lets a task run (they are all microtasks). So the loop spun for ever: the JS thread locked up
 * (back did nothing, native scroll still worked), each turn queued a state update, and after about a minute Hermes crashed
 * with SIGSEGV inside RuntimeScheduler::performMicrotaskCheckpoint. A turn that came back too soon to have played anything
 * now waits `retryMs` on a real timer, so React draws, the next turn gets the stage's real fire(), and the loop can never
 * hold the JS thread.
 */
export interface FireLoopOptions {
  /** One turn: play the effect once. Resolves when it is over (or at once if nothing played). */
  fire: () => Promise<void> | void;
  /** Checked before each turn and after it. */
  keepGoing: () => boolean;
  /** Called before each turn with its number (0 for the first). */
  onTurn?: (n: number) => void;
  /** Turns at most (default: no limit). */
  maxTurns?: number;
  /** A turn shorter than this did not play (the stage waits the effect's length + 50 ms). */
  minTurnMs?: number;
  /** How long to wait on a real timer after such a turn, before the next one. */
  retryMs?: number;
  now?: () => number;
  wait?: (ms: number) => Promise<void>;
}

const realWait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/**
 * The stage's side of the same rule: gives `get()`'s value as soon as it has one, checking again every `stepMs` on a real
 * timer, and gives null after `maxMs`. It never answers "nothing" at once, so a caller in a loop always waits real time.
 * `schedule` returns a cancel function; the stage cancels a pending check when it unmounts or fires again.
 */
export function whenReady<T>(get: () => T | null | undefined, done: (value: T | null) => void,
  { stepMs = 50, maxMs = 1000, now = Date.now, schedule = (f: () => void, ms: number) => { const h = setTimeout(f, ms); return () => clearTimeout(h); } }:
  { stepMs?: number; maxMs?: number; now?: () => number; schedule?: (f: () => void, ms: number) => () => void } = {}): () => void {
  const t0 = now();
  let cancel = () => {};
  const check = () => {
    const v = get();
    if (v != null) { done(v); return; }
    if (now() - t0 >= maxMs) { done(null); return; }
    cancel = schedule(check, stepMs);
  };
  const v = get();
  if (v != null) done(v); else cancel = schedule(check, stepMs);
  return () => cancel();
}

/** Returns the number of turns played. */
export async function fireLoop({ fire, keepGoing, onTurn, maxTurns, minTurnMs = 40, retryMs = 250, now = Date.now, wait = realWait }: FireLoopOptions): Promise<number> {
  let n = 0, short = false;
  while (keepGoing() && (maxTurns == null || n < maxTurns)) {
    if (short) { await wait(retryMs); if (!keepGoing()) break; }   // the last turn played nothing: let a real task run
    onTurn?.(n);
    const t0 = now();
    await fire();
    n++;
    short = now() - t0 < minTurnMs;
  }
  return n;
}
