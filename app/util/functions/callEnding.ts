import type { CrisisResource } from "../../api/crisis";

/** Does a call that just ended count as practice? */
export function callCounts(p: {
  reason: string | null;
  /** The other person was heard at least once. */
  agentSpoke: boolean;
  /** The helpline was shown during this call. */
  safetyTalk: boolean;
}): boolean {
  if (p.reason === "limit_reached") return true;
  if (!p.agentSpoke) return false;
  // A program call that dropped asks the user what to do. After a safety talk
  // nothing is asked: it counts, without a message.
  if (p.reason === "dropped") return p.safetyTalk;
  return !["technical_difficulty", "idle_timeout", "crisis"].includes(p.reason ?? "");
}

/** "1737, Need to talk?" is a name and a question. Only the name fits in a sentence. */
const shortName = (resource: CrisisResource) => resource.helplineName.split(",")[0].trim();

/** Who answers and how to reach them, in one line, for the sheet during a call. */
export function helplineLine(resource: CrisisResource): string {
  // No number to show below, so keep every word about what to do.
  if (!resource.phone || !resource.emergencyNumber) return resource.description;
  // The rest is about the emergency number, which has its own link.
  const first = resource.description.split(/\.\s+(?=[A-Z])/)[0].replace(/\.$/, "");
  return `${shortName(resource)}. ${first}.`;
}

/** The words on the one card shown when a call with a safety talk has ended. */
export function safetyEndText(resource: CrisisResource): string {
  if (!resource.phone) return "The call has ended. You can find someone to talk to near you.";
  const name = shortName(resource);
  const the = /^\d.*line$/i.test(name) ? "the " : "";
  return `The call has ended. Someone at ${the}${name} can talk now.`;
}
