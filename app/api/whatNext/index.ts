import axiosClient from "../axiosClient";

/** "Is something coming up?" */
export type ComingUp = "INTERVIEW" | "HARD_TALK" | "DATE" | "TELLING" | "NOTHING";

export interface WhatNextState {
  /** The program they finished. */
  title: string;
  /** May we ask "What next?" now. */
  ask: boolean;
}

export interface NextProgram {
  packId: string;
  catalogKey: string;
  title: string;
  days: number;
  owned: boolean;
  /** Why this one, in the user's own words. */
  reason: string;
}

export async function getWhatNext(packId: string): Promise<WhatNextState> {
  return (await axiosClient.get(`/packs/${packId}/what-next`)).data;
}

/** Up to 3 programs, best first. None: show nothing. */
export async function getNextPrograms(packId: string, comingUp: ComingUp): Promise<NextProgram[]> {
  return (await axiosClient.post(`/packs/${packId}/what-next`, { comingUp })).data.programs;
}

/** The program they opened, or null for "Not now". */
export async function answerWhatNext(packId: string, openedPackId: string | null): Promise<void> {
  await axiosClient.post(`/packs/${packId}/what-next/answer`, { openedPackId });
}
