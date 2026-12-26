import axiosClient from "../axiosClient";
import { Tutorial } from "./types";

export type TechniqueStage = "learn" | "practice" | "test";

export interface TechniqueProgress {
  techniqueId: string;
  learnCompleted: boolean;
  practiceCompleted: boolean;
  quizCompleted: boolean;
  quizScore: number | null;
}

/** Mark a stage complete (idempotent). Test accepts an optional quiz score. */
export async function markTechniqueStage(
  techniqueId: string,
  stage: TechniqueStage,
  quizScore?: number,
): Promise<TechniqueProgress> {
  const response = await axiosClient.post(
    `/library/techniques/${techniqueId}/progress/${stage}`,
    quizScore !== undefined ? { quizScore } : {},
  );
  return response.data;
}

export async function getTutorialByTechnique(
  techniqueId: string
): Promise<Tutorial> {
  try {
    const response = await axiosClient.get(
      `/library/techniques/${techniqueId}/tutorial`
    );
    const tut = response.data;
    console.log("Fetched Tutorial Data:", tut);
    return tut;
  } catch (error) {
    console.error(
      "There was a problem with the getTutorialByTechnique api call:",
      error
    );
    throw error;
  }
}

/** The tutorial id a Library video opens with, for a caller that may only know the technique. */
export async function resolveTutorialId(
  techniqueId: string,
  tutorialId?: string,
): Promise<string> {
  if (tutorialId) return tutorialId;
  const tutorial = await getTutorialByTechnique(techniqueId);
  if (!tutorial?.id) throw new Error(`No tutorial for ${techniqueId}`);
  return tutorial.id;
}

// -----------------------------------------------------
//  NEW VIDEO PAYWALL FUNCTIONS
// -----------------------------------------------------

/**
 * Fetches a secure, short-lived URL for a *premium* video.
 * This will only succeed if the user is authenticated and has a paid subscription.
 * @param tutorialId The unique ID (UUID) of the tutorial, not the techniqueId.
 * @returns An object containing the secure videoUrl.
 */
export async function getPremiumVideoUrl(
  tutorialId: string
): Promise<{ videoUrl: string }> {
  try {
    const response = await axiosClient.get(
      `/library/tutorials/${tutorialId}/video-url`
    );
    return response.data; // e.g., { videoUrl: "https://s3.signed..." }
  } catch (error) {
    console.error(
      "There was a problem with the getPremiumVideoUrl api call:",
      error
    );
    // This will throw a 403 "Forbidden" error if the user is not premium
    throw error;
  }
}
