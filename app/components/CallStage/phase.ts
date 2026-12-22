/** What the calling screen shows. Pure, so it is tested without the call. */
export type StagePhase = "ready" | "dial" | "them" | "me" | "think" | "end";

type CallState =
  | "connecting"
  | "user_listening"
  | "agent_preparing"
  | "agent_playing"
  | "interrupting"
  | "ending"
  | "technical_difficulty";

export function stagePhase(s: {
  state: CallState;
  isCalling: boolean;
  isConnecting: boolean;
  /** They have spoken once. They always greet first, so before that it still rings. */
  pickedUp: boolean;
}): StagePhase {
  if (!s.isCalling) return s.isConnecting ? "dial" : "ready";
  switch (s.state) {
    case "agent_playing":
      return "them";
    case "ending":
    case "technical_difficulty":
      return "end";
    case "connecting":
      return "dial";
    case "agent_preparing":
      return s.pickedUp ? "think" : "dial";
    default:
      return s.pickedUp ? "me" : "dial";
  }
}

/** "4:05" from seconds. Never below zero. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
