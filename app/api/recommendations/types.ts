export interface PracticeSuggestion {
  id: string;
  contentType:
    | "READING_PRACTICE"
    | "COGNITIVE_PRACTICE"
    | "FUN_PRACTICE"
    | "EXPOSURE_PRACTICE";
  activityType: string;
  title: string;
  description: string;
  priority: number;
  difficulty: string;
  dominantPhoneme?: string;
  /**
   * For a TECHNIQUE suggestion, the Library technique it opens.
   *
   * Sent by the server so this screen no longer needs its own
   * activity-to-technique map. That map drifted twice: once into a 404 dead
   * end, once into a screen showing one technique while teaching another.
   */
  techniqueId?: string;
}
