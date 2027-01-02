import type { ImageSourcePropType } from "react-native";

/**
 * The free preview stories: a short story people play with their finger, one or more per program. Each one is a small web page on
 * our file server (`scripts/stories`), because the drawings and sounds of all stories together are far too big for the app itself.
 */
export interface PreviewStory {
  /** For analytics, and for whose turn it is. */
  id: string;
  /** The folder on the file server. */
  folder: string;
  /** Two stories can share one folder. */
  query?: string;
  /** How long a play takes, rounded: the card says it. */
  minutes: number;
  /** The picture on the program page. */
  art: ImageSourcePropType;
  /** The picture's own background: behind it, and while the story loads. */
  color: string;
  /** True when dark ink reads on `color`. */
  light: boolean;
}

const YELLOW = "#F1BE0B", BLUE = "#6FB3DA", PURPLE = "#665EE7", GREEN = "#00585A";

/** A program with several stories shows them in this order, one per play. */
export const PREVIEW_STORIES: Record<string, PreviewStory[]> = {
  art_of_disclosure: [{ id: "loud", minutes: 1, folder: "loud", art: require("../assets/story-cards/loud.webp"), color: GREEN, light: false }],
  bouncing_back: [
    { id: "fable", minutes: 2, folder: "fable", art: require("../assets/story-cards/fable.webp"), color: BLUE, light: true },
    { id: "coffee", minutes: 2, folder: "coffee", art: require("../assets/story-cards/coffee.webp"), color: "#FD6041", light: true },
    { id: "tina", minutes: 4, folder: "nina", query: "s=a", art: require("../assets/story-cards/tina.webp"), color: PURPLE, light: false },
    { id: "penguins", minutes: 4, folder: "nina", query: "s=b", art: require("../assets/story-cards/penguins.webp"), color: BLUE, light: true },
  ],
  breaking_thought_traps: [{ id: "nine", minutes: 2, folder: "nine", art: require("../assets/story-cards/nine.webp"), color: YELLOW, light: true }],
  dating_intimacy: [{ id: "dog", minutes: 2, folder: "dog", art: require("../assets/story-cards/dog.webp"), color: YELLOW, light: true }],
  hard_conversations: [{ id: "hard", minutes: 1, folder: "hard", art: require("../assets/story-cards/hard.webp"), color: GREEN, light: false }],
  interview_ready: [{ id: "interview", minutes: 1, folder: "interview", art: require("../assets/story-cards/interview.webp"), color: PURPLE, light: false }],
  panic_button: [{ id: "panic", minutes: 2, folder: "panic", art: require("../assets/story-cards/panic.webp"), color: "#054B51", light: false }],
  speech_toolkit: [{ id: "chair", minutes: 2, folder: "chair", art: require("../assets/story-cards/chair.webp"), color: YELLOW, light: true }],
  understanding_your_voice: [{ id: "home", minutes: 2, folder: "home", art: require("../assets/story-cards/home.webp"), color: YELLOW, light: true }],
  word_swap: [
    { id: "dragon", minutes: 1, folder: "dragon", art: require("../assets/story-cards/dragon.webp"), color: "#1D2146", light: false },
    { id: "bus", minutes: 2, folder: "bus", art: require("../assets/story-cards/bus.webp"), color: BLUE, light: true },
  ],
};
