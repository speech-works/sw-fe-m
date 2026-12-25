/**
 * How each Library video is cut into short parts, in seconds of the video.
 * At the end of a cut the video stops on `hold`, and you say `say` or answer `ask`.
 */
import { ImageSourcePropType } from "react-native";

/** `right` is missing when every answer is fine. */
export type Ask = { q: string; rows: string[]; right?: number };
export type Cut = { a: number; b: number; hold?: ImageSourcePropType; say?: string; ask?: Ask };
export type Part = { title: string; still: ImageSourcePropType; segs: Cut[] };

export const SHORT_NAME: Record<string, string> = {
  IDENTIFICATION: "Identification",
  ACCEPTANCE: "Acceptance",
  VOCAL_WARMUP: "Humming",
  CANCELLATIONS: "Cancellations",
  CONTINUOUS_PHONATION: "Continuous Phonation",
  EASY_ONSET: "Easy Onset",
  SELF_DISCLOSURE: "Self-Disclosure",
  PASSIVE_AIRFLOW: "Passive Airflow",
  COGNITIVE_RESTRUCTURING: "Cognitive Restructuring",
  YAWN_SIGH_TECHNIQUE: "Yawn Sigh",
  HIERARCHY_EXPOSURE: "Hierarchy Approach",
  PROLONGED_SPEECH: "Prolonged Speech",
  VALUES_CLARIFICATION: "Values Clarification",
  VOLUNTARY_STUTTERING: "Voluntary Stuttering",
  LIGHT_ARTICULATORY_CONTACT: "Light Contact",
  FEARED_WORD_APPROACH: "Feared Word Approach",
  ACT_DEFUSION: "ACT Defusion",
  GLOTTAL_FRY: "Glottal Fry",
};

/** Filmed 9:16. The others are 4:5 and get a wall above and a floor below. */
export const TALL = new Set(["ACCEPTANCE", "EASY_ONSET", "PROLONGED_SPEECH", "SELF_DISCLOSURE", "VOCAL_WARMUP", "FEARED_WORD_APPROACH", "ACT_DEFUSION", "COGNITIVE_RESTRUCTURING", "VALUES_CLARIFICATION", "HIERARCHY_EXPOSURE"]);

export const PARTS: Record<string, Part[]> = {
  LIGHT_ARTICULATORY_CONTACT: [
    { title: "Hard or soft?", still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-0.webp"), segs: [{ a: 63.05, b: 64.25 }, { a: 69.95, b: 70.95, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h01.webp"), ask: { q: "Which one is softer?", rows: ["The first one", "The second one"], right: 1 } }, { a: 56.6, b: 72.0 }] },
    { title: "Start with your breath", still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-1.webp"), segs: [{ a: 84.6, b: 123.6 }] },
    { title: "Two sounds", still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-2.webp"), segs: [{ a: 174.0, b: 188.15, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h20.webp"), say: "p" }, { a: 188.45, b: 201.6, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h21.webp"), say: "b" }] },
    { title: "Five words", still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-3.webp"), segs: [{ a: 326.1, b: 334.65, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h30.webp"), say: "paper" }, { a: 335.5, b: 344.6, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h31.webp"), say: "ball" }, { a: 346.1, b: 350.15, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h31.webp"), say: "tumble" }, { a: 351.1, b: 355.95, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h30.webp"), say: "dog" }, { a: 361.4, b: 365.7, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h34.webp"), say: "cake" }] },
    { title: "One sentence", still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-4.webp"), segs: [{ a: 428.3, b: 432.5, hold: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-h34.webp"), say: "I have a big black dog" }] },
  ],
  IDENTIFICATION: [
    { title: "Notice it first", still: require("../../../../assets/library/parts/IDENTIFICATION-0.webp"), segs: [{ a: 33.6, b: 65.9 }] },
    { title: "Three kinds", still: require("../../../../assets/library/parts/IDENTIFICATION-1.webp"), segs: [{ a: 66.05, b: 101.1 }, { a: 88.8, b: 92.45, hold: require("../../../../assets/library/parts/IDENTIFICATION-h11.webp"), ask: { q: "Which kind was that?", rows: ["Repetition", "Prolongation", "Block"], right: 1 } }] },
    { title: "Give it a name", still: require("../../../../assets/library/parts/IDENTIFICATION-2.webp"), segs: [{ a: 107.6, b: 132.75 }] },
    { title: "Look and listen", still: require("../../../../assets/library/parts/IDENTIFICATION-3.webp"), segs: [{ a: 152.75, b: 171.0 }] },
    { title: "Why it helps", still: require("../../../../assets/library/parts/IDENTIFICATION-4.webp"), segs: [{ a: 171.3, b: 196.6 }, { a: 205.85, b: 214.0 }] },
  ],
  CANCELLATIONS: [
    { title: "A second chance", still: require("../../../../assets/library/parts/CANCELLATIONS-0.webp"), segs: [{ a: 36.11, b: 45.32 }] },
    { title: "Stop, pause, again", still: require("../../../../assets/library/parts/CANCELLATIONS-1.webp"), segs: [{ a: 71.87, b: 106.52 }] },
    { title: "Try it", still: require("../../../../assets/library/parts/CANCELLATIONS-2.webp"), segs: [{ a: 107.1, b: 133.5, hold: require("../../../../assets/library/parts/CANCELLATIONS-h20.webp"), say: "cat" }, { a: 134.0, b: 144.7, hold: require("../../../../assets/library/parts/CANCELLATIONS-h21.webp"), say: "I want to go" }] },
    { title: "Take your time", still: require("../../../../assets/library/parts/CANCELLATIONS-3.webp"), segs: [{ a: 145.03, b: 155.47 }, { a: 173.25, b: 179.57 }] },
  ],
  GLOTTAL_FRY: [
    { title: "A low, creaky voice", still: require("../../../../assets/library/parts/GLOTTAL_FRY-0.webp"), segs: [{ a: 55.58, b: 76.43 }, { a: 91.66, b: 114.04 }] },
    { title: "Find the sound", still: require("../../../../assets/library/parts/GLOTTAL_FRY-1.webp"), segs: [{ a: 99.4, b: 110.3, hold: require("../../../../assets/library/parts/GLOTTAL_FRY-h10.webp"), say: "aaah" }, { a: 110.6, b: 113.4 }, { a: 114.1, b: 127.15, hold: require("../../../../assets/library/parts/GLOTTAL_FRY-h12.webp"), say: "aaah" }] },
    { title: "Loose or tight?", still: require("../../../../assets/library/parts/GLOTTAL_FRY-2.webp"), segs: [{ a: 122.7, b: 127.15 }, { a: 130.1, b: 132.2, hold: require("../../../../assets/library/parts/GLOTTAL_FRY-h21.webp"), ask: { q: "Which one is looser?", rows: ["The first one", "The second one"], right: 0 } }, { a: 131.99, b: 147.08 }] },
    { title: "A little every day", still: require("../../../../assets/library/parts/GLOTTAL_FRY-3.webp"), segs: [{ a: 159.65, b: 178.86 }, { a: 187.79, b: 194.1 }] },
  ],
  PASSIVE_AIRFLOW: [
    { title: "Which one is softer?", still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-0.webp"), segs: [{ a: 133.05, b: 136.4 }, { a: 139.75, b: 142.55, hold: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-h01.webp"), ask: { q: "Which one is softer?", rows: ["The first one", "The second one"], right: 0 } }, { a: 50.72, b: 75.89 }] },
    { title: "A small stream of air", still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-1.webp"), segs: [{ a: 82.18, b: 104.3, hold: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-h10.webp"), say: "ah" }] },
    { title: "One word", still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-2.webp"), segs: [{ a: 113.13, b: 119.28, hold: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-h20.webp"), say: "apple" }] },
    { title: "A sentence", still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-3.webp"), segs: [{ a: 127.8, b: 136.4, hold: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-h30.webp"), say: "I want an apple" }, { a: 142.53, b: 148.9, hold: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-h31.webp"), say: "Can I open it?" }] },
    { title: "Take your time", still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-4.webp"), segs: [{ a: 164.58, b: 173.46 }, { a: 183.4, b: 195.11 }] },
  ],
  VOLUNTARY_STUTTERING: [
    { title: "On purpose", still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-0.webp"), segs: [{ a: 38.84, b: 57.47 }] },
    { title: "Make it gentle", still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-1.webp"), segs: [{ a: 69.98, b: 80.09 }, { a: 97.25, b: 104.57 }] },
    { title: "One word", still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-2.webp"), segs: [{ a: 104.6, b: 109.87, hold: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-h20.webp"), say: "hello" }, { a: 120.8, b: 125.96, hold: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-h21.webp"), say: "hello" }] },
    { title: "A sentence", still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-3.webp"), segs: [{ a: 131.42, b: 137.65, hold: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-h30.webp"), say: "I want water" }, { a: 137.83, b: 140.59, hold: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-h31.webp"), say: "Can I please have that?" }] },
    { title: "Stay calm", still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-4.webp"), segs: [{ a: 140.52, b: 149.52 }, { a: 159.98, b: 170.86 }] },
  ],
  YAWN_SIGH_TECHNIQUE: [
    { title: "Open your throat", still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-0.webp"), segs: [{ a: 46.22, b: 60.24 }] },
    { title: "Yawn, then sigh", still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-1.webp"), segs: [{ a: 60.25, b: 86.1, hold: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-h10.webp"), say: "aaah" }, { a: 92.3, b: 110.4, hold: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-h11.webp"), say: "aaah" }, { a: 110.58, b: 116.34 }] },
    { title: "The silent one", still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-2.webp"), segs: [{ a: 116.25, b: 131.75 }] },
    { title: "Before you speak", still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-3.webp"), segs: [{ a: 148.17, b: 163.27 }] },
  ],
  CONTINUOUS_PHONATION: [
    { title: "With gaps, or without?", still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-0.webp"), segs: [{ a: 97.8, b: 106.19 }, { a: 142.27, b: 144.55, hold: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-h01.webp"), ask: { q: "Which one has no gaps?", rows: ["The first one", "The second one"], right: 1 } }, { a: 57.62, b: 67.94 }] },
    { title: "Say it in one go", still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-1.webp"), segs: [{ a: 113.27, b: 141.17 }, { a: 142.27, b: 144.55, hold: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-h11.webp"), say: "Paper dolls are beautiful" }] },
    { title: "Air is like petrol", still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-2.webp"), segs: [{ a: 151.5, b: 178.2 }, { a: 204.84, b: 215.8 }] },
    { title: "Refuel at the full stop", still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-3.webp"), segs: [{ a: 243.62, b: 261.0, hold: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-h30.webp"), say: "Today is sports day" }, { a: 261.0, b: 263.95, hold: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-h31.webp"), say: "I can't wait" }] },
  ],
  ACCEPTANCE: [
    { title: "Put the judgment down", still: require("../../../../assets/library/parts/ACCEPTANCE-0.webp"), segs: [{ a: 1.79, b: 15.7 }, { a: 26.39, b: 30.47 }] },
    { title: "Say it to yourself", still: require("../../../../assets/library/parts/ACCEPTANCE-1.webp"), segs: [{ a: 30.43, b: 42.6, hold: require("../../../../assets/library/parts/ACCEPTANCE-h10.webp"), say: "I stutter" }, { a: 43.04, b: 44.9, hold: require("../../../../assets/library/parts/ACCEPTANCE-h11.webp"), say: "It is part of how I communicate" }, { a: 44.78, b: 48.9, hold: require("../../../../assets/library/parts/ACCEPTANCE-h12.webp"), say: "I don't need to fix myself" }, { a: 49.01, b: 51.3, hold: require("../../../../assets/library/parts/ACCEPTANCE-h13.webp"), say: "I am okay exactly as I am" }] },
    { title: "Let it settle", still: require("../../../../assets/library/parts/ACCEPTANCE-2.webp"), segs: [{ a: 53.02, b: 68.72 }, { a: 68.8, b: 84.32 }] },
  ],
  EASY_ONSET: [
    { title: "Hard or soft?", still: require("../../../../assets/library/parts/EASY_ONSET-0.webp"), segs: [{ a: 48.83, b: 49.77 }, { a: 52.08, b: 53.23, hold: require("../../../../assets/library/parts/EASY_ONSET-h01.webp"), ask: { q: "Which one is softer?", rows: ["The first one", "The second one"], right: 1 } }, { a: 3.44, b: 23.2 }] },
    { title: "A tiny sigh first", still: require("../../../../assets/library/parts/EASY_ONSET-1.webp"), segs: [{ a: 23.18, b: 46.18 }] },
    { title: "Say it softly", still: require("../../../../assets/library/parts/EASY_ONSET-2.webp"), segs: [{ a: 46.39, b: 53.23, hold: require("../../../../assets/library/parts/EASY_ONSET-h20.webp"), say: "apple" }, { a: 53.84, b: 69.33, hold: require("../../../../assets/library/parts/EASY_ONSET-h21.webp"), say: "I am" }] },
  ],
  PROLONGED_SPEECH: [
    { title: "When speech is fast", still: require("../../../../assets/library/parts/PROLONGED_SPEECH-0.webp"), segs: [{ a: 3.84, b: 18.37 }] },
    { title: "Stretch the vowels", still: require("../../../../assets/library/parts/PROLONGED_SPEECH-1.webp"), segs: [{ a: 18.37, b: 46.0 }] },
    { title: "Slow motion", still: require("../../../../assets/library/parts/PROLONGED_SPEECH-2.webp"), segs: [{ a: 45.98, b: 57.5, hold: require("../../../../assets/library/parts/PROLONGED_SPEECH-h20.webp"), say: "I am speaking slowly" }] },
    { title: "Then speed up", still: require("../../../../assets/library/parts/PROLONGED_SPEECH-3.webp"), segs: [{ a: 58.05, b: 71.23 }] },
  ],
  SELF_DISCLOSURE: [
    { title: "Tell them first", still: require("../../../../assets/library/parts/SELF_DISCLOSURE-0.webp"), segs: [{ a: 2.6, b: 36.5 }] },
    { title: "Your sentence", still: require("../../../../assets/library/parts/SELF_DISCLOSURE-1.webp"), segs: [{ a: 41.3, b: 49.14, hold: require("../../../../assets/library/parts/SELF_DISCLOSURE-h10.webp"), say: "I sometimes stutter" }, { a: 49.05, b: 52.75, hold: require("../../../../assets/library/parts/SELF_DISCLOSURE-h11.webp"), say: "That's normal for me" }] },
    { title: "A simple fact", still: require("../../../../assets/library/parts/SELF_DISCLOSURE-2.webp"), segs: [{ a: 52.98, b: 62.35 }, { a: 67.45, b: 80.44 }] },
  ],
  VOCAL_WARMUP: [
    { title: "Your voice is an instrument", still: require("../../../../assets/library/parts/VOCAL_WARMUP-0.webp"), segs: [{ a: 4.44, b: 16.7 }] },
    { title: "Feel it in your lips", still: require("../../../../assets/library/parts/VOCAL_WARMUP-1.webp"), segs: [{ a: 16.58, b: 38.5 }] },
    { title: "Hum", still: require("../../../../assets/library/parts/VOCAL_WARMUP-2.webp"), segs: [{ a: 43.77, b: 48.87, hold: require("../../../../assets/library/parts/VOCAL_WARMUP-h20.webp"), say: "mmm" }, { a: 51.92, b: 57.2 }, { a: 57.75, b: 64.06, hold: require("../../../../assets/library/parts/VOCAL_WARMUP-h22.webp"), say: "morning" }] },
    { title: "Take it with you", still: require("../../../../assets/library/parts/VOCAL_WARMUP-3.webp"), segs: [{ a: 64.11, b: 79.24 }] },
  ],
  FEARED_WORD_APPROACH: [
    { title: "Words you avoid", still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-0.webp"), segs: [{ a: 2.57, b: 15.6 }] },
    { title: "Why the fear grows", still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-1.webp"), segs: [{ a: 18.84, b: 32.44 }] },
    { title: "Pick one word", still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-2.webp"), segs: [{ a: 42.77, b: 50.36, hold: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-h20.webp"), say: "Your word" }, { a: 50.88, b: 56.81, hold: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-h21.webp"), say: "Your word" }, { a: 60.94, b: 67.28, hold: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-h22.webp"), say: "Your word" }] },
    { title: "One word at a time", still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-3.webp"), segs: [{ a: 67.28, b: 75.45 }] },
  ],
  ACT_DEFUSION: [
    { title: "When a thought takes over", still: require("../../../../assets/library/parts/ACT_DEFUSION-0.webp"), segs: [{ a: 9.9, b: 22.88 }, { a: 34.68, b: 39.06 }] },
    { title: "Give it a name", still: require("../../../../assets/library/parts/ACT_DEFUSION-1.webp"), segs: [{ a: 53.86, b: 69.25, hold: require("../../../../assets/library/parts/ACT_DEFUSION-h10.webp"), ask: { q: "Which one gives you distance?", rows: ["“I will block”", "“I am having the thought that I will block”"], right: 1 } }] },
    { title: "Watch the train", still: require("../../../../assets/library/parts/ACT_DEFUSION-2.webp"), segs: [{ a: 72.51, b: 89.25 }, { a: 90.36, b: 102.93 }] },
  ],
  COGNITIVE_RESTRUCTURING: [
    { title: "Thoughts and stuttering", still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-0.webp"), segs: [{ a: 3.78, b: 20.49 }] },
    { title: "The cycle", still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-1.webp"), segs: [{ a: 35.81, b: 43.71 }, { a: 43.73, b: 54.25 }] },
    { title: "Three questions", still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-2.webp"), segs: [{ a: 54.43, b: 74.25 }, { a: 37.55, b: 39.75, hold: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-h21.webp"), ask: { q: "A fact or a guess?", rows: ["A fact", "A guess"], right: 1 } }] },
    { title: "True, not just happy", still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-3.webp"), segs: [{ a: 74.36, b: 92.12 }, { a: 92.56, b: 98.5 }] },
  ],
  VALUES_CLARIFICATION: [
    { title: "Why do you practice?", still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-0.webp"), segs: [{ a: 2.56, b: 16.29 }, { a: 31.87, b: 36.61 }] },
    { title: "Picture it", still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-1.webp"), segs: [{ a: 36.62, b: 57.17 }] },
    { title: "Your why", still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-2.webp"), segs: [{ a: 56.7, b: 69.4, hold: require("../../../../assets/library/parts/VALUES_CLARIFICATION-h20.webp"), ask: { q: "What do you practice for?", rows: ["To connect with people", "To lead", "To be seen"] } }] },
    { title: "Remember it", still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-3.webp"), segs: [{ a: 69.54, b: 85.5 }, { a: 85.6, b: 91.01 }] },
  ],
  HIERARCHY_EXPOSURE: [
    { title: "Why avoiding grows fear", still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-0.webp"), segs: [{ a: 3.62, b: 14.5 }] },
    { title: "One step at a time", still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-1.webp"), segs: [{ a: 28.64, b: 35.73 }] },
    { title: "Five rungs", still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-2.webp"), segs: [{ a: 42.91, b: 75.01 }] },
    { title: "Your first rung", still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-3.webp"), segs: [{ a: 75.14, b: 85.6, hold: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-h30.webp"), ask: { q: "What is your first rung?", rows: ["Read a sentence aloud", "Talk to someone I trust"] } }, { a: 86.03, b: 90.29 }, { a: 91.35, b: 97.22 }] },
  ],
};
