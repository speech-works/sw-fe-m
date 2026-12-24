import type { ChoiceOption } from "../design-system";

/**
 * The start questions (master plan 13). Three before sign-up, one after the
 * first practice, one when Community is first opened.
 *
 * KEEP IN SYNC WITH: sw-be-2/src/util/startAnswers.ts. The server refuses a
 * key it does not know. Both sides pin the same lists in a test.
 */
export const START_KEYS = {
  WHERE: "start.where",
  SOON: "start.soon",
  HARDEST: "start.hardest",
  MOMENT: "start.moment",
  VOICE: "start.voice",
} as const;

export const MOST_PLACES = 3;

export interface StartQuestion {
  id: "where" | "soon" | "hardest";
  key: string;
  heading: string;
  options: ChoiceOption[];
}

/** Before sign-up, in order. */
export const START_QUESTIONS: StartQuestion[] = [
  {
    id: "where",
    key: START_KEYS.WHERE,
    heading: "Where do you want to speak up more?",
    options: [
      { key: "CALLS", label: "Phone calls" },
      { key: "SHOPS", label: "Shops and cafes" },
      { key: "WORK", label: "At work" },
      { key: "INTERVIEWS", label: "Job interviews" },
      { key: "DATES", label: "Dates and new people" },
      { key: "TELLING", label: "Telling people I stutter" },
      { key: "GROUP", label: "Speaking in a group" },
    ],
  },
  {
    id: "soon",
    key: START_KEYS.SOON,
    heading: "Is one of these coming up in the next month?",
    options: [
      { key: "INTERVIEW", label: "A job interview" },
      { key: "HARD_TALK", label: "A hard talk with someone" },
      { key: "DATE", label: "A date" },
      { key: "TELLING", label: "Telling someone I stutter" },
      { key: "NOTHING", label: "No, nothing soon" },
    ],
  },
  {
    id: "hardest",
    key: START_KEYS.HARDEST,
    heading: "What is hardest for you now?",
    options: [
      { key: "FEAR", label: "Fear before I speak" },
      { key: "STUCK", label: "Getting stuck while I speak" },
      { key: "AFTER", label: "Thoughts after a hard moment" },
      { key: "SWAP", label: "I avoid words or places" },
      { key: "NOT_SURE", label: "Not sure" },
    ],
  },
];

export type Moment = "WAKE" | "LUNCH" | "HOME" | "BED";
/** After the first practice. The time can be changed in the reminder settings. */
export const MOMENTS: { key: Moment; label: string; time: string }[] = [
  { key: "WAKE", label: "After I wake up", time: "08:00" },
  { key: "LUNCH", label: "After lunch", time: "13:30" },
  { key: "HOME", label: "On my way home", time: "18:00" },
  { key: "BED", label: "Before bed", time: "21:30" },
];

/** When Community is first opened. */
export const VOICE_OPTIONS: ChoiceOption[] = [
  { key: "TOO_HARD", label: "Too hard right now" },
  { key: "WANT_TO_TRY", label: "Hard, but I want to try" },
  { key: "OK", label: "OK for me" },
  { key: "HELPING", label: "I already help others" },
];

export type StartAnswers = Record<string, string | string[] | undefined>;

export const isAnswered = (value: StartAnswers[string]): boolean => !!value?.length;

export const answeredCount = (answers: StartAnswers): number =>
  START_QUESTIONS.filter((q) => isAnswered(answers[q.key])).length;

/** The first question without an answer, or null when all three have one. */
export const nextQuestion = (answers: StartAnswers): StartQuestion | null =>
  START_QUESTIONS.find((q) => !isAnswered(answers[q.key])) ?? null;

/** The server gives the first call that fits, in this order. */
const FIRST_CALLS: { places: string[]; name: string }[] = [
  { places: ["CALLS", "SHOPS"], name: "Ask for store hours" },
  { places: ["DATES"], name: "Check on a friend" },
  { places: ["INTERVIEWS"], name: "Make a dinner reservation" },
  { places: ["WORK"], name: "Report a lost item" },
];

/** With no call that fits, the server starts with the easiest one. */
export function firstCallFor(answers: StartAnswers): string {
  const where = answers[START_KEYS.WHERE] ?? [];
  return (FIRST_CALLS.find((c) => c.places.some((p) => where.includes(p))) ?? FIRST_CALLS[0]).name;
}

export interface StartProgram {
  catalogKey: string;
  title: string;
  days: number;
  reason: string;
}

const PROGRAMS: Record<string, Record<string, StartProgram>> = {
  [START_KEYS.SOON]: {
    INTERVIEW: { catalogKey: "interview_ready", title: "Interview Ready", days: 14, reason: "For your interview" },
    HARD_TALK: { catalogKey: "hard_conversations", title: "The Hard Conversations", days: 9, reason: "For the hard talk coming up" },
    DATE: { catalogKey: "dating_intimacy", title: "Dating, Intimacy & Vulnerability", days: 7, reason: "For your date" },
    TELLING: { catalogKey: "art_of_disclosure", title: "The Art of Disclosure", days: 7, reason: "For telling someone you stutter" },
  },
  [START_KEYS.HARDEST]: {
    FEAR: { catalogKey: "panic_button", title: "The Panic Button", days: 7, reason: "You said fear before you speak is hardest" },
    STUCK: { catalogKey: "speech_toolkit", title: "The Speech Toolkit", days: 8, reason: "You said getting stuck is hardest" },
    AFTER: { catalogKey: "breaking_thought_traps", title: "Breaking Thought Traps", days: 7, reason: "You said thoughts after a hard moment are hardest" },
    SWAP: { catalogKey: "word_swap", title: "The Word Swap", days: 7, reason: "You said you avoid words or places" },
  },
};

/** What is coming up decides, then what is hardest. "Nothing soon" and "Not sure" name no program. */
export function programFor(answers: StartAnswers): StartProgram | null {
  for (const key of [START_KEYS.SOON, START_KEYS.HARDEST]) {
    const program = PROGRAMS[key][String(answers[key])];
    if (program) return program;
  }
  return null;
}
