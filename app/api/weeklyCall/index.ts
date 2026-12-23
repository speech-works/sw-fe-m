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
