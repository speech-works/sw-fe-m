import axiosClient from "../axiosClient";
import type { CrisisResource } from "../crisis";

export type MomentKind = "INTERVIEW" | "CALL" | "SPEAKING" | "TALK" | "DATE" | "OTHER";
export type MomentFear = "NOT_WAIT" | "NOT_GOOD_ENOUGH" | "LAUGH" | "OWN";
export type MomentOutcome = "NO" | "YES" | "A_LITTLE" | "NOT_GONE" | "DONE";
export type MomentNext = "KEPT_TALKING" | "TOOK_A_MOMENT" | "GOT_HELP" | "STOPPED";

export interface Moment {
  id: string;
  kind: MomentKind;
  /** A real call, in their words. */
  callText: string | null;
  /** YYYY-MM-DD, or null for a call that is only practised so far. */
  onDay: string | null;
  fear: MomentFear | null;
  fearText: string | null;
}

/** `GET /moments/home`: at most one of the two is set. */
export interface HomeMoment {
  ask: Moment | null;
  near: (Moment & { isToday: boolean; lastTime: "DID_NOT_HAPPEN" | "WENT_ANYWAY" | null }) | null;
}

export async function getHomeMoment(): Promise<HomeMoment> {
  const { data } = await axiosClient.get("/moments/home");
  return { ask: data?.ask?.id ? data.ask : null, near: data?.near?.id ? data.near : null };
}

/** `helpline` is set when the words point to danger. Nothing was saved then. */
export async function addMoment(input: {
  kind: MomentKind;
  callText?: string;
  onDay?: string;
  fear?: MomentFear;
  fearText?: string;
}): Promise<{ moment: Moment | null; helpline: CrisisResource | null }> {
  const { data } = await axiosClient.post("/moments", input);
  return data;
}

export async function planMoment(id: string, onDay: string): Promise<void> {
  await axiosClient.put(`/moments/${id}/day`, { onDay });
}

export async function answerMoment(id: string, outcome: MomentOutcome, didNext?: MomentNext): Promise<void> {
  await axiosClient.post(`/moments/${id}/answer`, { outcome, didNext });
}

/** The helpline when the words point to danger, else null. The server never stores the words. */
export async function checkWords(text: string): Promise<CrisisResource | null> {
  const { data } = await axiosClient.post("/moments/check-words", { text });
  return data?.helpline ?? null;
}
