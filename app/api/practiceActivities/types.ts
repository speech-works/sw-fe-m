import {
    CognitivePractice,
    ExposurePractice,
    FunPractice,
    ReadingPractice,
} from "../dailyPractice/types";
import { PracticeSession } from "../practiceSessions";

///////////////// DAILY PRACTICE ACTIVITIES TYPES //////////////

export enum PracticeActivityContentType {
  FUN_PRACTICE = "FUN_PRACTICE",
  READING_PRACTICE = "READING_PRACTICE",
  EXPOSURE_PRACTICE = "EXPOSURE_PRACTICE",
  COGNITIVE_PRACTICE = "COGNITIVE_PRACTICE",
  // Add other types as needed for daily sessions
}

export interface PracticeActivity {
  id: string;
  session?: PracticeSession;
  status: "NOT_STARTED" | "ONGOING" | "COMPLETED" | "ABORTED";
  contentType: PracticeActivityContentType;
  funPractice?: FunPractice;
  readingPractice?: ReadingPractice;
  cognitivePractice?: CognitivePractice;
  exposurePractice?: ExposurePractice;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  /**
   * Which growth axes this attempt moved, resolved SERVER-SIDE from the growth
   * point registry. Computed per response, never stored.
   *
   * NOTHING RENDERS THIS. The server still computes it, and the field is kept
   * so the type describes what the wire actually carries, but every surface
   * that showed these counts is gone: the progress-report card, the completion
   * chip and the Today strip. There is no label map left to render it through.
   *
   * Enum values (`STEADIER`, never a display name). Absent on responses that do
   * not go through the enrichment path, and empty for the activity types the
   * registry deliberately omits.
   */
  axesMoved?: string[];
  packId?: string | null;
  moduleId?: string | null;
  /** AI calls only: the server gave this call back, or it counts as used. */
  callOutcome?: "given_back" | "used" | null;
  /** Reframe only: the thought and the reply the person kept. */
  reframeCompletionData?: ReframeCompletionPayload | null;
  /** Drills only: what the person wrote in the box before finishing. */
  completionNotes?: string | null;
}

/**
 * What a person keeps from a Reframe practice. Always the pair: a reply shown
 * later without the thought it answers makes little sense.
 */
export interface ReframeCompletionPayload {
  thought: string;
  reply: string;
  source: "picked" | "written";
  /**
   * Every pair kept in that completion, in the order saved. Set by servers
   * that store several; the top-level pair is then the last of them.
   */
  replies?: ReframeReply[];
}

/** One thought and the reply kept for it. */
export interface ReframeReply {
  thought: string;
  reply: string;
  source: "picked" | "written";
}

/*
 * Completing an activity carries nothing but who did it.
 *
 * It used to accept `effortScore`, `autonomyScore` and `accuracyScore` from a
 * modal shown after every practice. Those were stored, averaged, and read by a
 * five-axis model that no screen in this app ever displayed. Removed with it.
 */
export interface CompleteActivityRequest {
  userId: string;
}
