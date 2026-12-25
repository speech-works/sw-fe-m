import type { CallOutcome } from "../../api/practiceActivities/callOutcome";

export interface StoppedCall {
  title: string;
  body: string;
  /** The call is still theirs, so they can dial again from here. */
  canTryAgain: boolean;
}

/**
 * What to say when a call stopped (master plan 13c). It answers the one
 * question they have: do I still have my call?
 */
export function stoppedCall(outcome: CallOutcome | "checking"): StoppedCall {
  const title = "The call stopped";
  if (outcome === "given_back") return { title, body: "Your call is still here.", canTryAgain: true };
  if (outcome === "used") return { title, body: "This call counts as used.", canTryAgain: false };
  if (outcome === "checking") return { title, body: "Checking your call.", canTryAgain: false };
  return { title, body: "We are still checking your call. Look again in a few minutes.", canTryAgain: false };
}
