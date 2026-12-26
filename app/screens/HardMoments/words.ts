import type { Moment, MomentFear, MomentKind, MomentNext, MomentOutcome } from "../../api/moments";

/** The longest text the server keeps. */
export const MAX_WORDS = 120;

export const KINDS: { key: MomentKind; label: string }[] = [
  { key: "INTERVIEW", label: "A job interview" },
  { key: "CALL", label: "A phone call" },
  { key: "SPEAKING", label: "Speaking to a group" },
  { key: "TALK", label: "A hard talk with someone" },
  { key: "DATE", label: "A date" },
  { key: "OTHER", label: "Something else" },
];

export const FEARS: { key: MomentFear; label: string }[] = [
  { key: "NOT_WAIT", label: "They will not wait for me" },
  { key: "NOT_GOOD_ENOUGH", label: "They will think I am not good enough" },
  { key: "LAUGH", label: "They will laugh" },
  { key: "OWN", label: "Something else" },
];

export const OUTCOMES: { key: MomentOutcome; label: string }[] = [
  { key: "NO", label: "No" },
  { key: "YES", label: "Yes" },
  { key: "A_LITTLE", label: "A little" },
  { key: "NOT_GONE", label: "I did not go" },
];

export const CALL_OUTCOMES: { key: MomentOutcome; label: string }[] = [
  { key: "DONE", label: "Yes" },
  { key: "NOT_GONE", label: "Not yet" },
];

export const NEXTS: { key: MomentNext; label: string }[] = [
  { key: "KEPT_TALKING", label: "I kept talking" },
  { key: "TOOK_A_MOMENT", label: "I took a moment, then went on" },
  { key: "GOT_HELP", label: "Someone helped me" },
  { key: "STOPPED", label: "I stopped" },
];

const NAME: Record<MomentKind, string> = {
  INTERVIEW: "interview",
  CALL: "phone call",
  SPEAKING: "talk to a group",
  TALK: "hard talk",
  DATE: "date",
  OTHER: "plan",
};

/** "Your interview", or their own words for a call. */
export const momentName = (m: Pick<Moment, "kind" | "callText">): string => m.callText || `Your ${NAME[m.kind]}`;

/** The small line on Home: "INTERVIEW TOMORROW". */
export const nearLine = (m: Pick<Moment, "kind">, isToday: boolean): string =>
  `${m.kind === "OTHER" ? "your plan" : NAME[m.kind]} ${isToday ? "today" : "tomorrow"}`.toUpperCase();

/** What they feared, in the app's words or their own. */
export const fearText = (m: Pick<Moment, "fear" | "fearText">): string =>
  m.fear === "OWN" ? (m.fearText ?? "") : (FEARS.find((f) => f.key === m.fear)?.label ?? "");
