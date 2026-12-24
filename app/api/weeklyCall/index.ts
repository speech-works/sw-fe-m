import axiosClient from "../axiosClient";

/** `GET /weekly-call`. The server counts the days; the app only shows them. */
export interface WeeklyCall {
  open: boolean;
  /** The last day the open call can be taken, YYYY-MM-DD, or null. */
  openUntilDate: string | null;
  daysDone: number;
  /** 5, or 3 in the first week of a new account. */
  daysNeeded: number;
  /** Practice days that opened the open call: 3 for a first week's call. Missing on an older server. */
  openedWithDays?: number;
  practisedToday: boolean;
  /** This week's call was earned. With `open` false, it has been taken. */
  earnedThisWeek: boolean;
  canStillEarn: boolean;
  /** The last day of the user's own week, YYYY-MM-DD. */
  weekEndsDate: string;
  situation: { practiceId: string; name: string } | null;
}

export async function getWeeklyCall(): Promise<WeeklyCall> {
  const { data } = await axiosClient.get("/weekly-call");
  // Not an answer about the Weekly Call. Home then shows what it did before.
  if (typeof data?.weekEndsDate !== "string" || typeof data.daysNeeded !== "number") {
    throw new Error("[weeklyCall] unexpected answer");
  }
  return data;
}

export type CallFelt = "GOOD" | "OK" | "HARD";
export type CallHardest = "STUCK" | "FEAR" | "SWAPPED" | "THOUGHTS" | "NOTHING";

export interface CallReflectionResult {
  /** One program about what they tapped, or null when nothing should be shown. */
  program: { packId: string; catalogKey: string; title: string; days: number; owned: boolean } | null;
  /** The next Weekly Call's situation. */
  situation: { practiceId: string; name: string } | null;
}

/** How the call was. Sending it again for the same call changes the answer. */
export async function saveCallReflection(input: {
  practiceActivityId: string;
  felt: CallFelt;
  hardest?: CallHardest;
  nextSituation?: "EASIER" | "SAME";
}): Promise<CallReflectionResult> {
  const { data } = await axiosClient.post("/weekly-call/reflections", input);
  return data;
}

/** They opened the program in the line, or said "Not now". */
export async function answerProgramLine(practiceActivityId: string, answer: "OPEN" | "LATER"): Promise<void> {
  await axiosClient.post(`/weekly-call/reflections/${practiceActivityId}/line`, { answer });
}
