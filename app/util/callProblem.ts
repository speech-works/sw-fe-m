const NOT_CONNECTED = "The call did not connect. Please try again.";
const NO_MIC = "The microphone did not start. Please try again.";

const PROBLEMS: Record<string, string> = {
  "Connection timed out": NOT_CONNECTED,
  "Connection error": NOT_CONNECTED,
  "AI setup timed out": NOT_CONNECTED,
  "Audio failed to start": NOT_CONNECTED,
  "Audio setup failed.": NOT_CONNECTED,
  "Call service unavailable": NOT_CONNECTED,
  "Call setup failed": NOT_CONNECTED,
  "Call validation failed": NOT_CONNECTED,
  "Mic setup failed": NO_MIC,
  "Please sign in again": "Please sign in again to make a call.",
};

/** Plain words for a step of a call that failed. Null when the step is not a problem. */
export function callProblem(step: string): string | null {
  return PROBLEMS[step] ?? (step.startsWith("Mic error") ? NO_MIC : null);
}
