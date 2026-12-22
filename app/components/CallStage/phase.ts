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
  /** The user asked for help and it is on its way. */
  helping?: boolean;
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
      return s.pickedUp ? (s.helping ? "think" : "me") : "dial";
  }
}

/**
 * The big button during a call: one place, two jobs (founder pick, 23 Dec 2026).
 * "help" until the user speaks, then "pass" to say "I'm done". When a pause ends
 * the turn there is nothing to pass, so it only helps. `on`: it can be pressed.
 */
export function bigButton(s: {
  mine: boolean;
  spoke: boolean;
  takeYourTime: boolean;
  /** False with a server that cannot help yet. */
  canHelp: boolean;
}): { job: "help" | "pass"; on: boolean } | null {
  if (s.canHelp && (!s.takeYourTime || (s.mine && !s.spoke))) return { job: "help", on: s.mine && !s.spoke };
  return s.takeYourTime ? { job: "pass", on: s.mine } : null;
}

/** A loud sound this long is a voice. A cough or a knock is shorter. */
const VOICE_MS = 450;
const VOICE_GAP_MS = 250;

/** Adds up loud sound from the microphone. `heard` is true once it is long enough to be a voice. */
export class VoiceTimer {
  private total = 0;
  private lastLoudAt = 0;

  heard(loud: boolean, now: number): boolean {
    if (loud) {
      const gap = now - this.lastLoudAt;
      this.total = this.lastLoudAt && gap <= VOICE_GAP_MS ? this.total + gap : 0;
      this.lastLoudAt = now;
    }
    return this.total >= VOICE_MS;
  }

  reset(): void {
    this.total = 0;
    this.lastLoudAt = 0;
  }
}

/** "4:05" from seconds. Never below zero. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
