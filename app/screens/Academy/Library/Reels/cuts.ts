/**
 * The Library videos as parts, in seconds of the video.
 * The whole video plays: every cut starts exactly where the one before it ends.
 * Only the logo at the very start and end is left out, and in Identification
 * a passage that was recorded twice (133 to 148 s). At `b` the video stops
 * when there is something to `say`, `do` or `ask`, always in a real pause.
 */
import { ImageSourcePropType } from "react-native";

/** `right` is missing when every answer is fine. */
export type Ask = { q: string; rows: string[]; right?: number };
/** `say` is said aloud, `do` is silent. `cue` is how, in a few words after "Now you". */
export type Step = { say?: string; do?: string; cue?: string };
/** `then`: more steps on the same picture, one after the other. */
export type Cut = Step & { a: number; b: number; ask?: Ask; then?: Step[] };
export type Part = { title: string; still: ImageSourcePropType; segs: Cut[] };

/** You choose this word yourself. */
export const YOUR_WORD = "Your word";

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
export const TALL = new Set([
  "ACCEPTANCE",
  "EASY_ONSET",
  "PROLONGED_SPEECH",
  "SELF_DISCLOSURE",
  "VOCAL_WARMUP",
  "FEARED_WORD_APPROACH",
  "ACT_DEFUSION",
  "COGNITIVE_RESTRUCTURING",
  "VALUES_CLARIFICATION",
  "HIERARCHY_EXPOSURE",
]);

export const PARTS: Record<string, Part[]> = {
  IDENTIFICATION: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/IDENTIFICATION-0.webp"),
      segs: [{ a: 9.2, b: 33.38 }],
    },
    {
      title: "What it is",
      still: require("../../../../assets/library/parts/IDENTIFICATION-1.webp"),
      segs: [{ a: 33.38, b: 65.99 }],
    },
    {
      title: "Three kinds",
      still: require("../../../../assets/library/parts/IDENTIFICATION-2.webp"),
      segs: [{ a: 65.99, b: 109.47 }],
    },
    {
      title: "Give it a name",
      still: require("../../../../assets/library/parts/IDENTIFICATION-3.webp"),
      segs: [{ a: 109.47, b: 133.46 }],
    },
    {
      title: "Look and listen",
      still: require("../../../../assets/library/parts/IDENTIFICATION-4.webp"),
      segs: [{ a: 148.3, b: 171.25 }],
    },
    {
      title: "Why it helps",
      still: require("../../../../assets/library/parts/IDENTIFICATION-5.webp"),
      segs: [{ a: 171.25, b: 199.83 }],
    },
    {
      title: "Be kind to yourself",
      still: require("../../../../assets/library/parts/IDENTIFICATION-6.webp"),
      segs: [{ a: 199.83, b: 217.1 }],
    },
  ],
  ACCEPTANCE: [
    {
      title: "Put the judgment down",
      still: require("../../../../assets/library/parts/ACCEPTANCE-0.webp"),
      segs: [{ a: 0, b: 30.45 }],
    },
    {
      title: "Say it to yourself",
      still: require("../../../../assets/library/parts/ACCEPTANCE-1.webp"),
      segs: [
        { a: 30.45, b: 42.55, say: "I stutter" },
        { a: 42.55, b: 44.95, say: "It is part of how I communicate" },
        { a: 44.95, b: 48.8, say: "I don't need to fix myself in this moment" },
        { a: 48.8, b: 51.48, say: "I am okay exactly as I am" },
      ],
    },
    {
      title: "Let it settle",
      still: require("../../../../assets/library/parts/ACCEPTANCE-2.webp"),
      segs: [
        { a: 51.48, b: 53.6, say: "I stutter. I am okay exactly as I am." },
        { a: 53.6, b: 88.36 },
      ],
    },
  ],
  VOCAL_WARMUP: [
    {
      title: "Your voice is an instrument",
      still: require("../../../../assets/library/parts/VOCAL_WARMUP-0.webp"),
      segs: [{ a: 0, b: 16.62 }],
    },
    {
      title: "Feel it in your lips",
      still: require("../../../../assets/library/parts/VOCAL_WARMUP-1.webp"),
      segs: [{ a: 16.62, b: 43.82 }],
    },
    {
      title: "Hum",
      still: require("../../../../assets/library/parts/VOCAL_WARMUP-2.webp"),
      segs: [
        { a: 43.82, b: 57.2, say: "mmm", cue: "feel it in your lips" },
        { a: 57.2, b: 67.3, say: "mmmorning" },
      ],
    },
    {
      title: "Take it with you",
      still: require("../../../../assets/library/parts/VOCAL_WARMUP-3.webp"),
      segs: [{ a: 67.3, b: 83.34 }],
    },
  ],
  CANCELLATIONS: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/CANCELLATIONS-0.webp"),
      segs: [{ a: 8.9, b: 36.12 }],
    },
    {
      title: "A second chance",
      still: require("../../../../assets/library/parts/CANCELLATIONS-1.webp"),
      segs: [{ a: 36.12, b: 72.66 }],
    },
    {
      title: "Step by step",
      still: require("../../../../assets/library/parts/CANCELLATIONS-2.webp"),
      segs: [{ a: 72.66, b: 107.03 }],
    },
    {
      title: "Try it",
      still: require("../../../../assets/library/parts/CANCELLATIONS-3.webp"),
      segs: [
        {
          a: 107.03,
          b: 133.4,
          say: "c-c-cat",
          then: [
            { do: "Pause. Breathe. Let go." },
            { say: "cat", cue: "loosely" },
          ],
        },
        { a: 133.4, b: 144.47, say: "I want to go" },
      ],
    },
    {
      title: "Take your time",
      still: require("../../../../assets/library/parts/CANCELLATIONS-4.webp"),
      segs: [{ a: 144.47, b: 168.28 }],
    },
    {
      title: "A little every day",
      still: require("../../../../assets/library/parts/CANCELLATIONS-5.webp"),
      segs: [{ a: 168.28, b: 194.6 }],
    },
  ],
  CONTINUOUS_PHONATION: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-0.webp"),
      segs: [{ a: 9, b: 36.67 }],
    },
    {
      title: "One sound into the next",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-1.webp"),
      segs: [{ a: 36.67, b: 77.17 }],
    },
    {
      title: "With gaps",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-2.webp"),
      segs: [{ a: 77.17, b: 113.24 }],
    },
    {
      title: "In one go",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-3.webp"),
      segs: [{ a: 113.24, b: 150.78 }],
    },
    {
      title: "Air is like petrol",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-4.webp"),
      segs: [{ a: 150.78, b: 180 }],
    },
    {
      title: "Let the air move",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-5.webp"),
      segs: [{ a: 180, b: 216.9 }],
    },
    {
      title: "Plan your breath",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-6.webp"),
      segs: [{ a: 216.9, b: 243.6 }],
    },
    {
      title: "A line from a book",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-7.webp"),
      segs: [{ a: 243.6, b: 272.25 }],
    },
    {
      title: "Practice with a book",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-8.webp"),
      segs: [{ a: 272.25, b: 309.1 }],
    },
    {
      title: "A quarter tank",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-9.webp"),
      segs: [{ a: 309.1, b: 330.4 }],
    },
  ],
  EASY_ONSET: [
    {
      title: "Hard starts",
      still: require("../../../../assets/library/parts/EASY_ONSET-0.webp"),
      segs: [{ a: 0, b: 23.18 }],
    },
    {
      title: "A tiny sigh first",
      still: require("../../../../assets/library/parts/EASY_ONSET-1.webp"),
      segs: [{ a: 23.18, b: 46.39 }],
    },
    {
      title: "Start it softly",
      still: require("../../../../assets/library/parts/EASY_ONSET-2.webp"),
      segs: [{ a: 46.39, b: 69.57, say: "apple", cue: "a little air first" }],
    },
  ],
  SELF_DISCLOSURE: [
    {
      title: "Tell them first",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-0.webp"),
      segs: [{ a: 0, b: 12.12 }],
    },
    {
      title: "It is a fact",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-1.webp"),
      segs: [{ a: 12.12, b: 41.33 }],
    },
    {
      title: "Your sentence",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-2.webp"),
      segs: [
        {
          a: 41.33,
          b: 57.7,
          say: "Just so you know, I sometimes stutter. If I take a second on a word, that's normal for me.",
        },
      ],
    },
    {
      title: "A simple fact",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-3.webp"),
      segs: [{ a: 57.7, b: 85.71 }],
    },
  ],
  PASSIVE_AIRFLOW: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-0.webp"),
      segs: [{ a: 8.3, b: 51.2 }],
    },
    {
      title: "What it is",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-1.webp"),
      segs: [{ a: 51.2, b: 82.18 }],
    },
    {
      title: "A small stream of air",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-2.webp"),
      segs: [
        { a: 82.18, b: 104.46, say: "ah" },
        { a: 104.46, b: 113.11 },
      ],
    },
    {
      title: "One word",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-3.webp"),
      segs: [
        { a: 113.11, b: 119.22, say: "apple" },
        { a: 119.22, b: 124.78 },
      ],
    },
    {
      title: "A sentence",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-4.webp"),
      segs: [{ a: 124.78, b: 148.53 }],
    },
    {
      title: "Other words",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-5.webp"),
      segs: [{ a: 148.53, b: 165.15 }],
    },
    {
      title: "Take your time",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-6.webp"),
      segs: [{ a: 165.15, b: 196.9 }],
    },
  ],
  COGNITIVE_RESTRUCTURING: [
    {
      title: "Thoughts and stuttering",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-0.webp"),
      segs: [{ a: 0, b: 26.6 }],
    },
    {
      title: "The cycle",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-1.webp"),
      segs: [{ a: 26.6, b: 54.42 }],
    },
    {
      title: "Three questions",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-2.webp"),
      segs: [{ a: 54.42, b: 74.3 }],
    },
    {
      title: "Balanced and true",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-3.webp"),
      segs: [{ a: 74.3, b: 98.25 }],
    },
    {
      title: "Mind and body",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-4.webp"),
      segs: [{ a: 98.25, b: 114.64 }],
    },
  ],
  YAWN_SIGH_TECHNIQUE: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-0.webp"),
      segs: [{ a: 9.39, b: 40.05 }],
    },
    {
      title: "Open your throat",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-1.webp"),
      segs: [{ a: 40.05, b: 60.23 }],
    },
    {
      title: "Yawn, then sigh",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-2.webp"),
      segs: [{ a: 60.23, b: 92, say: "aaah" }],
    },
    {
      title: "Once more",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-3.webp"),
      segs: [
        { a: 92, b: 110.34, say: "aaah" },
        { a: 110.34, b: 116.26 },
      ],
    },
    {
      title: "The silent one",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-4.webp"),
      segs: [{ a: 116.26, b: 132.16 }],
    },
    {
      title: "Why it works",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-5.webp"),
      segs: [{ a: 132.16, b: 148.4 }],
    },
    {
      title: "Before you speak",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-6.webp"),
      segs: [{ a: 148.4, b: 172.2 }],
    },
  ],
  HIERARCHY_EXPOSURE: [
    {
      title: "Why avoiding grows fear",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-0.webp"),
      segs: [{ a: 0, b: 15.05 }],
    },
    {
      title: "One step at a time",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-1.webp"),
      segs: [{ a: 15.05, b: 43.12 }],
    },
    {
      title: "Five rungs",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-2.webp"),
      segs: [{ a: 43.12, b: 74.7 }],
    },
    {
      title: "Your first rung",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-3.webp"),
      segs: [{ a: 74.7, b: 85.4 }],
    },
    {
      title: "Boring is good",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-4.webp"),
      segs: [{ a: 85.4, b: 102.5 }],
    },
  ],
  PROLONGED_SPEECH: [
    {
      title: "When speech is fast",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-0.webp"),
      segs: [{ a: 0, b: 18.38 }],
    },
    {
      title: "Stretch the vowels",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-1.webp"),
      segs: [{ a: 18.38, b: 45.97 }],
    },
    {
      title: "Slow motion",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-2.webp"),
      segs: [{ a: 45.97, b: 57.7 }],
    },
    {
      title: "Then speed up",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-3.webp"),
      segs: [{ a: 57.7, b: 71.23 }],
    },
  ],
  VALUES_CLARIFICATION: [
    {
      title: "Why do you practice?",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-0.webp"),
      segs: [{ a: 0, b: 15.73 }],
    },
    {
      title: "Find your why",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-1.webp"),
      segs: [{ a: 15.73, b: 36.59 }],
    },
    {
      title: "Picture it",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-2.webp"),
      segs: [{ a: 36.59, b: 56.74 }],
    },
    {
      title: "What matters to you",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-3.webp"),
      segs: [
        {
          a: 56.74,
          b: 71.3,
          ask: {
            q: "What do you practice for?",
            rows: ["To connect with people", "To lead", "To be seen"],
          },
        },
      ],
    },
    {
      title: "Remember it",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-4.webp"),
      segs: [{ a: 71.3, b: 95.8 }],
    },
  ],
  VOLUNTARY_STUTTERING: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-0.webp"),
      segs: [{ a: 8.9, b: 38.86 }],
    },
    {
      title: "On purpose",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-1.webp"),
      segs: [{ a: 38.86, b: 64.44 }],
    },
    {
      title: "Make it gentle",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-2.webp"),
      segs: [{ a: 64.44, b: 104.61 }],
    },
    {
      title: "One word",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-3.webp"),
      segs: [
        { a: 104.61, b: 120.5, say: "h-h-hello", cue: "soft and relaxed" },
        { a: 120.5, b: 125.47, say: "hhhhello" },
        { a: 125.47, b: 131.43 },
      ],
    },
    {
      title: "A sentence",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-4.webp"),
      segs: [{ a: 131.43, b: 140.35 }],
    },
    {
      title: "Stay calm",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-5.webp"),
      segs: [{ a: 140.35, b: 170.81 }],
    },
    {
      title: "Start small",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-6.webp"),
      segs: [{ a: 170.81, b: 195.9 }],
    },
  ],
  LIGHT_ARTICULATORY_CONTACT: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-0.webp"),
      segs: [{ a: 8.89, b: 43.72 }],
    },
    {
      title: "As light as you can",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-1.webp"),
      segs: [{ a: 43.72, b: 81.96 }],
    },
    {
      title: "Start with your breath",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-2.webp"),
      segs: [{ a: 81.96, b: 132.59 }],
    },
    {
      title: "Two sounds",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-3.webp"),
      segs: [{ a: 132.59, b: 161.98 }],
    },
    {
      title: "Your turn",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-4.webp"),
      segs: [
        { a: 161.98, b: 188.13, say: "p" },
        { a: 188.13, b: 205.07, say: "b" },
      ],
    },
    {
      title: "Tip of the tongue",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-5.webp"),
      segs: [{ a: 205.07, b: 244.35, say: "t, d" }],
    },
    {
      title: "Back of the tongue",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-6.webp"),
      segs: [
        { a: 244.35, b: 281.1, say: "k, g" },
        { a: 281.1, b: 292.3 },
      ],
    },
    {
      title: "Words",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-7.webp"),
      segs: [{ a: 292.3, b: 334.71 }],
    },
    {
      title: "More words",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-8.webp"),
      segs: [
        { a: 334.71, b: 344.66, say: "ball" },
        { a: 344.66, b: 350.15, say: "tumble" },
        { a: 350.15, b: 355.8, say: "dog" },
        { a: 355.8, b: 365.78, say: "cake" },
        { a: 365.78, b: 372.28 },
      ],
    },
    {
      title: "Three things together",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-9.webp"),
      segs: [{ a: 372.28, b: 395.66 }],
    },
    {
      title: "Small phrases",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-10.webp"),
      segs: [{ a: 395.66, b: 428.21 }],
    },
    {
      title: "One sentence",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-11.webp"),
      segs: [{ a: 428.21, b: 443.14 }],
    },
    {
      title: "Through the alphabet",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-12.webp"),
      segs: [{ a: 443.14, b: 481.6 }],
    },
  ],
  FEARED_WORD_APPROACH: [
    {
      title: "Words you avoid",
      still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-0.webp"),
      segs: [{ a: 0, b: 18.85 }],
    },
    {
      title: "Why the fear grows",
      still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-1.webp"),
      segs: [{ a: 18.85, b: 42.8 }],
    },
    {
      title: "Pick one word",
      still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-2.webp"),
      segs: [
        { a: 42.8, b: 50.63, say: YOUR_WORD },
        { a: 50.63, b: 57.4, say: YOUR_WORD, cue: "with a soft start" },
        { a: 57.4, b: 60.7, say: YOUR_WORD, cue: "ease out if you block" },
        { a: 60.7, b: 67.35, say: YOUR_WORD, cue: "let it come as it comes" },
      ],
    },
    {
      title: "One word at a time",
      still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-3.webp"),
      segs: [{ a: 67.35, b: 79.03 }],
    },
  ],
  ACT_DEFUSION: [
    {
      title: "When a thought takes over",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-0.webp"),
      segs: [{ a: 0, b: 38.7 }],
    },
    {
      title: "A little distance",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-1.webp"),
      segs: [{ a: 38.7, b: 51.14 }],
    },
    {
      title: "Give it a name",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-2.webp"),
      segs: [{ a: 51.14, b: 69.29 }],
    },
    {
      title: "Watch the train",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-3.webp"),
      segs: [{ a: 69.29, b: 96.6 }],
    },
    {
      title: "You decide",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-4.webp"),
      segs: [{ a: 96.6, b: 106.3 }],
    },
  ],
  GLOTTAL_FRY: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-0.webp"),
      segs: [{ a: 8.5, b: 36.4 }],
    },
    {
      title: "What it can help with",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-0b.webp"),
      segs: [{ a: 36.4, b: 56.26 }],
    },
    {
      title: "A low, creaky voice",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-1.webp"),
      segs: [{ a: 56.26, b: 99.19 }],
    },
    {
      title: "Find the sound",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-2.webp"),
      segs: [
        { a: 99.19, b: 110.21, say: "aaah" },
        { a: 110.21, b: 126.49 },
      ],
    },
    {
      title: "Loose, not tight",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-3.webp"),
      segs: [{ a: 126.49, b: 163.1, say: "aaah" }],
    },
    {
      title: "A little every day",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-4.webp"),
      segs: [{ a: 163.1, b: 187.81 }],
    },
    {
      title: "It is about relaxing",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-5.webp"),
      segs: [{ a: 187.81, b: 206.1 }],
    },
  ],
};

/**
 * Places where the next idea came too soon: [from, to, more seconds]. Nobody
 * speaks there, so the video runs slower and the silence gets longer.
 */
export const CALM: Record<string, [number, number, number][]> = {
  IDENTIFICATION: [
    [46.63, 46.84, 0.9],
    [83.01, 83.4, 1.2],
    [109.41, 109.48, 1.5],
    [178.55, 179, 1.2],
  ],
  ACCEPTANCE: [
    [30.39, 30.48, 1.2],
    [55.49, 55.82, 2.5],
  ],
  VOCAL_WARMUP: [[33.05, 33.68, 1]],
  CANCELLATIONS: [
    [44.79, 45.28, 1.2],
    [82.87, 83.08, 1.2],
    [98.75, 99.38, 1.2],
    [120.05, 120.8, 1.2],
    [179.25, 179.52, 1],
  ],
  CONTINUOUS_PHONATION: [
    [67.67, 67.9, 1.2],
    [128.03, 128.24, 1],
    [141.03, 141.42, 1.2],
    [203.19, 203.48, 1.2],
    [242.49, 242.8, 1],
  ],
  EASY_ONSET: [
    [23.05, 23.24, 1],
    [46.03, 46.44, 1.2],
  ],
  PASSIVE_AIRFLOW: [
    [75.71, 76.18, 1.2],
    [112.63, 113.26, 1],
    [142.55, 143.06, 1],
    [173.13, 173.54, 1.5],
  ],
  COGNITIVE_RESTRUCTURING: [
    [69.95, 71.78, 1.5],
    [98.19, 98.26, 1],
  ],
  YAWN_SIGH_TECHNIQUE: [
    [60.07, 60.72, 1.5],
    [125.93, 126.26, 0.8],
    [155.77, 156.5, 1],
    [162.95, 163.64, 1],
  ],
  HIERARCHY_EXPOSURE: [
    [6.07, 7.38, 1.5],
    [29.65, 29.86, 1.2],
    [42.95, 43.12, 1.2],
    [89.99, 90.26, 1],
  ],
  PROLONGED_SPEECH: [
    [30.85, 30.96, 1.2],
    [39.05, 39.54, 1.2],
    [60.49, 60.62, 1],
  ],
  VALUES_CLARIFICATION: [
    [11.01, 11.64, 1.5],
    [44.37, 45.44, 2],
    [90.87, 92.26, 2],
  ],
  VOLUNTARY_STUTTERING: [
    [69.59, 70.04, 1.2],
    [84.39, 84.56, 1.5],
    [96.89, 97.3, 1.5],
    [131.35, 131.48, 1],
  ],
  LIGHT_ARTICULATORY_CONTACT: [
    [71.75, 71.82, 1.2],
    [88.15, 88.58, 1],
    [142.41, 142.62, 1],
    [150.13, 150.32, 1.8],
    [228.77, 228.88, 1],
    [253.17, 253.3, 1.5],
    [292.13, 292.34, 1],
    [325.93, 326.04, 1],
    [380.17, 380.36, 1.2],
  ],
  FEARED_WORD_APPROACH: [
    [18.45, 18.9, 1],
    [46.05, 46.58, 2],
    [70.29, 70.64, 1],
  ],
  ACT_DEFUSION: [
    [51.05, 51.22, 1],
    [82.91, 83.26, 2],
  ],
  GLOTTAL_FRY: [
    [44.49, 44.68, 1],
    [75.81, 76.12, 1.2],
    [91.17, 91.54, 1.2],
    [103.79, 103.86, 1.8],
  ],
};
