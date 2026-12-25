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

export interface EndMessage<Reason> {
  reason: Reason | null;
  stopped: CallOutcome | "checking" | null;
}

/**
 * What the message box shows. While it fades out both values are already empty,
 * so it keeps the last ones. A new message never keeps a part of the one before:
 * after a dropped call is finished and given back, "dropped" must be gone.
 */
export function endMessage<Reason>(last: EndMessage<Reason>, now: EndMessage<Reason>): EndMessage<Reason> {
  return now.reason !== null || now.stopped ? now : last;
}
