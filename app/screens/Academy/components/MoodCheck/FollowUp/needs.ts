import type { PracticeSuggestion } from "../../../../../api/recommendations/types";

/** What each kind of activity is for, as the person would say it. */
const NEED: Record<string, string> = {
  BREATHING: "To breathe slowly",
  MEDITATION: "To slow down",
  REFRAME: "To look at my thoughts",
  POEM: "Something gentle",
  QUOTE: "Something gentle",
  STORY: "A story",
  TECHNIQUE: "To practise my speech",
};

export interface NeedRow {
  key: string;
  label: string;
  hint?: string;
}

/** One row per activity: the need, and under it the activity it opens. No two rows read the same. */
export function needRows(suggestions: PracticeSuggestion[]): NeedRow[] {
  const used = new Set<string>();
  return suggestions.map((s) => {
    const name = s.dominantPhoneme ? `${s.title}, sound /${s.dominantPhoneme}/` : s.title;
    const need = NEED[s.activityType];
    if (!need || used.has(need)) return { key: s.id, label: name };
    used.add(need);
    return { key: s.id, label: need, hint: name };
  });
}
