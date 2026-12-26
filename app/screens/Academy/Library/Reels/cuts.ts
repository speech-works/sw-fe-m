/**
 * The Library videos as parts, in seconds of the video.
 * The whole video plays: every cut starts exactly where the one before it ends.
 * Only the logo at the very start and end is left out, and in Identification
 * a passage that was recorded twice (133 to 148 s). At `b` the video stops
 * when there is a step for you, always in a real pause.
 */
import { ImageSourcePropType } from "react-native";

/**
 * A question about you, or a guess. No row is ever marked right: the teacher
 * goes on with the answer. `keep`: the video remembers the row under this name
 * and uses it later, in this one viewing only.
 */
export type Ask = {
  q: string;
  /** A sentence the question is about. */
  line?: string;
  rows: string[];
  /** Tap all rows, one after the other. The first one is remembered. */
  order?: true;
  keep?: string;
  /** Said back instead of only going on, for the rows that need it. */
  replies?: Record<number, string>;
};
/**
 * One thing to do at a stop. `say` is aloud, `do` is silent, `cue` is how, in a
 * few words after "Now you". `find`: what you may have noticed, instead of the
 * line that goes on. `of` with `says` or `cues`: the words for the row you
 * picked before; without a pick `say` and `cue` stay, and with neither the
 * step is left out.
 */
export type Step = {
  say?: string;
  do?: string;
  ask?: Ask;
  cue?: string;
  find?: string[];
  /** The line that goes on, when it should not be the title. */
  after?: string;
  /** You make up the words, so they are not shown again at the end. */
  open?: true;
  of?: string;
  says?: string[];
  cues?: string[];
};
/** `then`: more steps on the same picture. `from`: where the short version starts. */
export type Cut = Step & { a: number; b: number; from?: number; then?: Step[] };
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
      segs: [
        {
          a: 65.99,
          b: 109.42,
          ask: {
            q: "Which one do you know best?",
            rows: ["I repeat", "I stretch", "I get stuck"],
          },
        },
      ],
    },
    {
      title: "Give it a name",
      still: require("../../../../assets/library/parts/IDENTIFICATION-3.webp"),
      segs: [{ a: 109.42, b: 133.46 }],
    },
    {
      title: "Look and listen",
      still: require("../../../../assets/library/parts/IDENTIFICATION-4.webp"),
      segs: [
        {
          a: 148.3,
          b: 163.6,
          ask: {
            q: "Think of one small stutter. Where did you feel it?",
            rows: ["Lips or jaw", "Throat", "Somewhere else"],
          },
        },
        { a: 163.6, b: 171.25 },
      ],
    },
    {
      title: "Why it helps",
      still: require("../../../../assets/library/parts/IDENTIFICATION-5.webp"),
      segs: [
        {
          a: 171.25,
          b: 186.92,
          from: 178.91,
          say: "I know that feeling. I've seen it before.",
        },
        { a: 186.92, b: 199.83 },
      ],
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
      segs: [{ a: 0.0, b: 30.45 }],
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
        {
          a: 51.48,
          b: 53.6,
          ask: {
            q: "Which one do you want to say again?",
            rows: [
              "I stutter",
              "I don't need to fix myself in this moment",
              "I am okay exactly as I am",
            ],
            keep: "line",
          },
          then: [
            {
              say: "I am okay exactly as I am",
              of: "line",
              says: [
                "I stutter",
                "I don't need to fix myself in this moment",
                "I am okay exactly as I am",
              ],
            },
          ],
        },
        {
          a: 53.6,
          b: 65.1,
          ask: {
            q: "Do the words feel true?",
            rows: ["Yes", "Partly", "Not yet"],
          },
        },
        { a: 65.1, b: 88.36 },
      ],
    },
  ],
  VOCAL_WARMUP: [
    {
      title: "Your voice is an instrument",
      still: require("../../../../assets/library/parts/VOCAL_WARMUP-0.webp"),
      segs: [{ a: 0.0, b: 16.62 }],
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
        {
          a: 43.82,
          b: 57.2,
          from: 44.19,
          say: "mmm",
          cue: "feel it in your lips",
        },
        { a: 57.2, b: 67.3, from: 57.79, say: "mmmorning" },
      ],
    },
    {
      title: "Take it with you",
      still: require("../../../../assets/library/parts/VOCAL_WARMUP-3.webp"),
      segs: [
        {
          a: 67.3,
          b: 78.6,
          from: 67.71,
          say: "mmm, then a name",
          cue: "someone you will see today",
          open: true,
        },
        { a: 78.6, b: 83.34 },
      ],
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
      segs: [
        {
          a: 36.12,
          b: 55.58,
          ask: {
            q: "After a stutter, what do you usually do?",
            rows: [
              "Hurry on",
              "Stop for a moment",
              "Say it again",
              "Something else",
            ],
          },
        },
        { a: 55.58, b: 72.66 },
      ],
    },
    {
      title: "Step by step",
      still: require("../../../../assets/library/parts/CANCELLATIONS-2.webp"),
      segs: [
        {
          a: 72.66,
          b: 95.6,
          from: 83.17,
          do: "Press your lips together, a little",
          cue: "feel it",
          after: "Let go with her",
        },
        { a: 95.6, b: 107.03 },
      ],
    },
    {
      title: "Try it",
      still: require("../../../../assets/library/parts/CANCELLATIONS-3.webp"),
      segs: [
        {
          a: 107.03,
          b: 133.4,
          from: 121.19,
          say: "c-c-cat",
          open: true,
          then: [
            { do: "Pause. Breathe. Let go." },
            { say: "cat", cue: "loosely" },
          ],
        },
        { a: 133.4, b: 144.47 },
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
      segs: [{ a: 9.0, b: 36.67 }],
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
      segs: [
        {
          a: 113.24,
          b: 144.66,
          from: 128.2,
          say: "Paper dolls are beautiful",
          cue: "let each word touch the next",
        },
        { a: 144.66, b: 150.78 },
      ],
    },
    {
      title: "Air is like petrol",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-4.webp"),
      segs: [
        {
          a: 150.78,
          b: 165.97,
          ask: {
            q: "When do you take a new breath?",
            rows: ["When the air is gone", "A little before that"],
          },
        },
        { a: 165.97, b: 180.0 },
      ],
    },
    {
      title: "Let the air move",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-5.webp"),
      segs: [
        {
          a: 180.0,
          b: 203.35,
          from: 192.95,
          do: "Breathe in. Hold it. Now let it go.",
          cue: "feel everything wait",
        },
        {
          a: 203.35,
          b: 217.1,
          ask: {
            q: "Where would you take a new breath?",
            rows: ["After “paper dolls”", "After “in my house”", "After “are”"],
            line: "I have paper dolls in my house. Paper dolls are beautiful.",
          },
        },
      ],
    },
    {
      title: "Plan your breath",
      still: require("../../../../assets/library/parts/CONTINUOUS_PHONATION-6.webp"),
      segs: [
        {
          a: 217.1,
          b: 225.7,
          from: 219.11,
          say: "I have paper dolls in my house. Paper dolls are beautiful.",
        },
        { a: 225.7, b: 243.6 },
      ],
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
      segs: [
        {
          a: 0.0,
          b: 13.1,
          ask: {
            q: "Which start is hard for you?",
            rows: ["My name", "I, as in I am", "Another word"],
            keep: "word",
          },
        },
        { a: 13.1, b: 23.18 },
      ],
    },
    {
      title: "A tiny sigh first",
      still: require("../../../../assets/library/parts/EASY_ONSET-1.webp"),
      segs: [
        { a: 23.18, b: 38.6, from: 28.55, do: "Let out a tiny sigh" },
        { a: 38.6, b: 46.39 },
      ],
    },
    {
      title: "Start it softly",
      still: require("../../../../assets/library/parts/EASY_ONSET-2.webp"),
      segs: [
        {
          a: 46.39,
          b: 54.82,
          say: "apple",
          cue: "your usual way",
          then: [
            { say: "apple", cue: "a little air first" },
            {
              ask: {
                q: "How did they feel?",
                rows: [
                  "The first felt easier",
                  "The second felt easier",
                  "About the same",
                ],
              },
            },
          ],
        },
        {
          a: 54.82,
          b: 69.57,
          from: 64.51,
          say: YOUR_WORD,
          cue: "a little air first",
          of: "word",
          says: ["Your name", "I am", YOUR_WORD],
        },
      ],
    },
  ],
  SELF_DISCLOSURE: [
    {
      title: "Tell them first",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-0.webp"),
      segs: [{ a: 0.0, b: 12.12 }],
    },
    {
      title: "It is a fact",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-1.webp"),
      segs: [
        {
          a: 12.12,
          b: 16.1,
          ask: {
            q: "Have you ever told someone?",
            rows: ["Yes", "Once or twice", "Not yet"],
          },
        },
        {
          a: 16.1,
          b: 41.33,
          ask: {
            q: "Which one sounds like a fact?",
            rows: [
              "Sorry, I have a bad stutter",
              "Just so you know, I sometimes stutter",
            ],
          },
        },
      ],
    },
    {
      title: "Your sentence",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-2.webp"),
      segs: [
        {
          a: 41.33,
          b: 57.7,
          from: 46.13,
          say: "Just so you know, I sometimes stutter. If I take a second on a word, that's normal for me.",
        },
      ],
    },
    {
      title: "A simple fact",
      still: require("../../../../assets/library/parts/SELF_DISCLOSURE-3.webp"),
      segs: [
        {
          a: 57.7,
          b: 81.0,
          ask: {
            q: "Who could you tell first?",
            rows: ["A friend", "Someone at work", "Someone else", "Nobody yet"],
          },
        },
        { a: 81.0, b: 85.71 },
      ],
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
      segs: [
        {
          a: 51.2,
          b: 66.4,
          ask: {
            q: "Where do words get stuck for you?",
            rows: [
              "In my throat",
              "At my lips or tongue",
              "Somewhere else",
              "It changes",
            ],
          },
        },
        { a: 66.4, b: 82.18 },
      ],
    },
    {
      title: "A small stream of air",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-2.webp"),
      segs: [
        {
          a: 82.18,
          b: 97.0,
          from: 91.8,
          do: "Let a little air out",
          cue: "a hand near your mouth",
        },
        { a: 97.0, b: 104.46, from: 97.42, say: "ah", cue: "on the same air" },
        { a: 104.46, b: 113.11 },
      ],
    },
    {
      title: "One word",
      still: require("../../../../assets/library/parts/PASSIVE_AIRFLOW-3.webp"),
      segs: [
        { a: 113.11, b: 119.22, from: 113.55, say: "apple" },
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
      segs: [
        {
          a: 148.53,
          b: 161.1,
          from: 149.25,
          say: YOUR_WORD,
          cue: "starts with a, e, i, o or u",
        },
        { a: 161.1, b: 165.15 },
      ],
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
      segs: [{ a: 0.0, b: 26.6 }],
    },
    {
      title: "The cycle",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-1.webp"),
      segs: [
        {
          a: 26.6,
          b: 44.5,
          ask: {
            q: "Which worry do you know?",
            rows: [
              "What people will think",
              "Losing control",
              "Something else",
            ],
          },
        },
        { a: 44.5, b: 54.42 },
      ],
    },
    {
      title: "Three questions",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-2.webp"),
      segs: [
        {
          a: 54.42,
          b: 74.3,
          from: 62.04,
          say: "What would you say to a friend?",
          cue: "say it aloud",
          open: true,
        },
      ],
    },
    {
      title: "Balanced and true",
      still: require("../../../../assets/library/parts/COGNITIVE_RESTRUCTURING-3.webp"),
      segs: [
        {
          a: 74.3,
          b: 90.6,
          from: 84.15,
          say: "I might stutter, and I can still say what I need to say",
        },
        { a: 90.6, b: 98.25 },
      ],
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
      segs: [
        { a: 60.23, b: 72.9, from: 60.79, do: "Yawn with your lips closed" },
        { a: 72.9, b: 92.0, from: 79.21, say: "aaah" },
      ],
    },
    {
      title: "Once more",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-3.webp"),
      segs: [
        {
          a: 92.0,
          b: 116.0,
          from: 104.89,
          say: "aaah",
          cue: "yawn first, then sigh",
          then: [
            {
              ask: {
                q: "Say hello. How does your voice feel now?",
                rows: ["Looser", "The same", "Not sure"],
              },
            },
          ],
        },
      ],
    },
    {
      title: "The silent one",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-4.webp"),
      segs: [{ a: 116.0, b: 132.16 }],
    },
    {
      title: "Why it works",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-5.webp"),
      segs: [{ a: 132.16, b: 148.4 }],
    },
    {
      title: "Before you speak",
      still: require("../../../../assets/library/parts/YAWN_SIGH_TECHNIQUE-6.webp"),
      segs: [
        {
          a: 148.4,
          b: 156.2,
          ask: {
            q: "Where could you try the silent yawn?",
            rows: [
              "Before a call",
              "Before a meeting",
              "Before I order food",
              "Somewhere else",
            ],
          },
        },
        { a: 156.2, b: 172.2 },
      ],
    },
  ],
  HIERARCHY_EXPOSURE: [
    {
      title: "Why avoiding grows fear",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-0.webp"),
      segs: [
        {
          a: 0.0,
          b: 6.7,
          ask: {
            q: "When you are afraid to speak, what do you do?",
            rows: [
              "Stay quiet",
              "Change my words",
              "Speak anyway",
              "Something else",
            ],
          },
        },
        { a: 6.7, b: 15.05 },
      ],
    },
    {
      title: "One step at a time",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-1.webp"),
      segs: [{ a: 15.05, b: 43.12 }],
    },
    {
      title: "Five rungs",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-2.webp"),
      segs: [
        {
          a: 43.12,
          b: 47.2,
          ask: {
            q: "Tap them, easiest first.",
            rows: ["Order in a shop", "Call a stranger", "Read aloud, alone"],
            order: true,
            keep: "rung",
          },
        },
        { a: 47.2, b: 74.7 },
      ],
    },
    {
      title: "Your first rung",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-3.webp"),
      segs: [{ a: 74.7, b: 85.4 }],
    },
    {
      title: "Boring is good",
      still: require("../../../../assets/library/parts/HIERARCHY_EXPOSURE-4.webp"),
      segs: [
        { a: 85.4, b: 90.15, from: 86.11, say: "I am on the first rung" },
        { a: 90.15, b: 102.5 },
      ],
    },
  ],
  PROLONGED_SPEECH: [
    {
      title: "When speech is fast",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-0.webp"),
      segs: [
        {
          a: 0.0,
          b: 18.2,
          ask: {
            q: "When do you feel pushed to talk fast?",
            rows: [
              "On the phone",
              "When someone is waiting",
              "When I am nervous",
              "Another time",
            ],
          },
        },
      ],
    },
    {
      title: "Stretch the vowels",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-1.webp"),
      segs: [{ a: 18.2, b: 45.97 }],
    },
    {
      title: "Slow motion",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-2.webp"),
      segs: [
        {
          a: 45.97,
          b: 57.7,
          say: "I am speaking slowly",
          cue: "feel your voice stay on",
        },
      ],
    },
    {
      title: "Then speed up",
      still: require("../../../../assets/library/parts/PROLONGED_SPEECH-3.webp"),
      segs: [
        {
          a: 57.7,
          b: 71.4,
          from: 60.75,
          ask: {
            q: "How much stretch do you want?",
            rows: ["A lot", "A little", "Almost none"],
            keep: "stretch",
          },
          then: [
            {
              say: "I am speaking slowly",
              cue: "your way",
              of: "stretch",
              cues: [
                "with a lot of stretch",
                "with a little stretch",
                "with almost no stretch",
              ],
            },
          ],
        },
      ],
    },
  ],
  VALUES_CLARIFICATION: [
    {
      title: "Why do you practice?",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-0.webp"),
      segs: [{ a: 0.0, b: 15.73 }],
    },
    {
      title: "Find your why",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-1.webp"),
      segs: [{ a: 15.73, b: 36.59 }],
    },
    {
      title: "Picture it",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-2.webp"),
      segs: [
        {
          a: 36.59,
          b: 56.76,
          from: 45.31,
          do: "Picture your moment. Who is there?",
        },
      ],
    },
    {
      title: "What matters to you",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-3.webp"),
      segs: [
        {
          a: 56.76,
          b: 71.3,
          from: 62.34,
          ask: {
            q: "What do you practice for?",
            rows: [
              "To connect with people",
              "To lead",
              "To be seen",
              "Something else",
            ],
            keep: "why",
          },
        },
      ],
    },
    {
      title: "Remember it",
      still: require("../../../../assets/library/parts/VALUES_CLARIFICATION-4.webp"),
      segs: [
        {
          a: 71.3,
          b: 91.5,
          from: 80.67,
          of: "why",
          says: [
            "I practice to connect with people",
            "I practice to lead",
            "I practice to be seen",
            "I practice for me",
          ],
        },
        { a: 91.5, b: 95.8 },
      ],
    },
  ],
  VOLUNTARY_STUTTERING: [
    {
      title: "Hello",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-0.webp"),
      segs: [
        {
          a: 8.9,
          b: 20.77,
          ask: {
            q: "Stuttering on purpose. How does that sound?",
            rows: ["Strange", "A bit scary", "I am curious", "Something else"],
          },
        },
        { a: 20.77, b: 38.86 },
      ],
    },
    {
      title: "On purpose",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-1.webp"),
      segs: [{ a: 38.86, b: 64.44 }],
    },
    {
      title: "Make it gentle",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-2.webp"),
      segs: [
        {
          a: 64.44,
          b: 74.43,
          ask: {
            q: "Which is more like you?",
            rows: ["I get stuck", "I repeat"],
          },
        },
        { a: 74.43, b: 104.61 },
      ],
    },
    {
      title: "One word",
      still: require("../../../../assets/library/parts/VOLUNTARY_STUTTERING-3.webp"),
      segs: [
        {
          a: 104.61,
          b: 120.5,
          from: 110.54,
          say: "h-h-hello",
          cue: "soft and relaxed",
        },
        { a: 120.5, b: 125.47, from: 120.99, say: "hhhhello" },
        {
          a: 125.47,
          b: 131.43,
          ask: {
            q: "How did that feel?",
            rows: ["Softer", "Strange", "The same"],
          },
        },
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
      segs: [
        {
          a: 170.81,
          b: 175.4,
          ask: {
            q: "Who could hear your first one?",
            rows: ["Only me", "Someone I trust"],
          },
        },
        { a: 175.4, b: 195.9 },
      ],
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
      segs: [
        {
          a: 43.72,
          b: 71.8,
          from: 64.59,
          do: "Press your lips together. Now let them just touch.",
        },
        { a: 71.8, b: 81.96 },
      ],
    },
    {
      title: "Start with your breath",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-2.webp"),
      segs: [
        {
          a: 81.96,
          b: 109.7,
          from: 96.83,
          do: "Breathe in. Feel it move out.",
          cue: "a hand on your belly",
        },
        { a: 109.7, b: 132.59 },
      ],
    },
    {
      title: "Two sounds",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-3.webp"),
      segs: [
        {
          a: 132.59,
          b: 146.8,
          from: 136.03,
          say: "p, b",
          cue: "two fingers on your throat",
          find: ["p buzzed", "b buzzed", "Not sure"],
        },
        {
          a: 146.8,
          b: 161.98,
          from: 150.31,
          ask: {
            q: "Which sounds are hard for you?",
            rows: ["p and b", "t and d", "k and g", "Other sounds"],
            keep: "sounds",
          },
        },
      ],
    },
    {
      title: "Your turn",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-4.webp"),
      segs: [
        { a: 161.98, b: 188.13, from: 178.87, say: "p" },
        {
          a: 188.13,
          b: 205.07,
          from: 196.87,
          say: "b",
          cue: "hand on your throat, feel it hum",
        },
      ],
    },
    {
      title: "Tip of the tongue",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-5.webp"),
      segs: [{ a: 205.07, b: 244.35, from: 238.13, say: "t, d" }],
    },
    {
      title: "Back of the tongue",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-6.webp"),
      segs: [
        { a: 244.35, b: 281.1, from: 274.71, say: "k, g" },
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
        { a: 334.71, b: 344.66, from: 335.47, say: "ball" },
        {
          a: 344.66,
          b: 371.3,
          from: 361.35,
          say: YOUR_WORD,
          cue: "starts with p, b, t, d, k or g",
          of: "sounds",
          cues: [
            "starts with p or b",
            "starts with t or d",
            "starts with k or g",
            "starts with your sound",
          ],
        },
      ],
    },
    {
      title: "Three things together",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-9.webp"),
      segs: [{ a: 371.3, b: 395.66 }],
    },
    {
      title: "Small phrases",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-10.webp"),
      segs: [{ a: 395.66, b: 428.21 }],
    },
    {
      title: "One sentence",
      still: require("../../../../assets/library/parts/LIGHT_ARTICULATORY_CONTACT-11.webp"),
      segs: [
        {
          a: 428.21,
          b: 443.14,
          from: 433.83,
          say: "One sentence for today",
          cue: "start it lightly",
          open: true,
        },
      ],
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
      segs: [
        {
          a: 0.0,
          b: 15.6,
          from: 8.03,
          ask: {
            q: "Which word would you like back?",
            rows: ["My name", "Something I order", "Another word"],
            keep: "word",
          },
        },
        { a: 15.6, b: 18.85 },
      ],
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
        {
          a: 42.8,
          b: 50.63,
          say: YOUR_WORD,
          of: "word",
          says: ["Your name", "Your order", YOUR_WORD],
        },
        {
          a: 50.63,
          b: 57.4,
          say: YOUR_WORD,
          cue: "with a soft start",
          of: "word",
          says: ["Your name", "Your order", YOUR_WORD],
        },
        {
          a: 57.4,
          b: 67.35,
          from: 60.99,
          say: YOUR_WORD,
          cue: "let it come as it comes",
          of: "word",
          says: ["Your name", "Your order", YOUR_WORD],
        },
      ],
    },
    {
      title: "One word at a time",
      still: require("../../../../assets/library/parts/FEARED_WORD_APPROACH-3.webp"),
      segs: [
        {
          a: 67.35,
          b: 75.75,
          ask: {
            q: "Where will your word go next?",
            rows: [
              "Said alone again",
              "To someone I trust",
              "Out in the world",
            ],
          },
        },
        { a: 75.75, b: 79.03 },
      ],
    },
  ],
  ACT_DEFUSION: [
    {
      title: "When a thought takes over",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-0.webp"),
      segs: [{ a: 0.0, b: 38.7 }],
    },
    {
      title: "A little distance",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-1.webp"),
      segs: [
        {
          a: 38.7,
          b: 46.1,
          ask: {
            q: "What happens to the thought?",
            rows: ["It goes away", "It stays, but holds you less"],
          },
        },
        { a: 46.1, b: 51.14 },
      ],
    },
    {
      title: "Give it a name",
      still: require("../../../../assets/library/parts/ACT_DEFUSION-2.webp"),
      segs: [
        { a: 51.14, b: 64.3, say: "I'm having the thought that..." },
        { a: 64.3, b: 69.29 },
      ],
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
      segs: [
        {
          a: 56.26,
          b: 91.35,
          ask: {
            q: "How is your throat right now?",
            rows: ["Loose", "A bit tight", "Tight"],
          },
        },
        { a: 91.35, b: 99.19 },
      ],
    },
    {
      title: "Find the sound",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-2.webp"),
      segs: [
        { a: 99.19, b: 110.21, say: "aaah", cue: "low, like a creaking door" },
        { a: 110.21, b: 126.49 },
      ],
    },
    {
      title: "Loose, not tight",
      still: require("../../../../assets/library/parts/GLOTTAL_FRY-3.webp"),
      segs: [
        {
          a: 126.49,
          b: 163.1,
          from: 152.43,
          say: "aaah",
          cue: "loose, not pushed",
          then: [
            {
              ask: {
                q: "And your throat now?",
                rows: ["Looser", "The same", "Tighter"],
                replies: { 2: "Then stop here for today." },
              },
            },
          ],
        },
      ],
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
