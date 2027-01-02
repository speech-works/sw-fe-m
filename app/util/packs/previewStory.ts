import AsyncStorage from "@react-native-async-storage/async-storage";
import { PREVIEW_STORIES, type PreviewStory } from "../../constants/previewStories";

/** Where the stories live. Empty: no story is offered anywhere, and nothing else changes. */
const BASE = (process.env.EXPO_PUBLIC_PREVIEW_STORIES_URL ?? "").replace(/\/+$/, "");

const TURN_KEY = "preview_story_turn";

async function turns(): Promise<Record<string, number>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(TURN_KEY)) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** The story this program shows next, or null when it has none (or no file server is set). */
export async function nextPreviewStory(catalogKey: string, base = BASE): Promise<PreviewStory | null> {
  const list = PREVIEW_STORIES[catalogKey];
  if (!base || !list?.length) return null;
  if (list.length === 1) return list[0];
  return list[((await turns())[catalogKey] ?? 0) % list.length];
}

/** This story was played: the next one has its turn. */
export async function previewStoryPlayed(catalogKey: string, storyId: string): Promise<void> {
  const at = PREVIEW_STORIES[catalogKey]?.findIndex((s) => s.id === storyId) ?? -1;
  if (at < 0) return;
  try {
    await AsyncStorage.setItem(TURN_KEY, JSON.stringify({ ...(await turns()), [catalogKey]: at + 1 }));
  } catch {
    // The same story comes again next time. Nothing is lost.
  }
}

/** `price`: the words of the price as the program page shows it. `edges`: the phone's notch and bar. An iPhone tells them to the story but not to its last page (an iframe), Android to neither. */
export function previewStoryUrl(story: PreviewStory, price: string | null, edges: { top: number; bottom: number } | null, base = BASE): string {
  const q = [story.query, price && `price=${encodeURIComponent(price)}`, edges && `top=${Math.round(edges.top)}&bottom=${Math.round(edges.bottom)}`];
  return `${base}/${story.folder}/index.html?${q.filter(Boolean).join("&")}`;
}

/** The story may only open its own pages. */
export const isPreviewStoryUrl = (url: string, base = BASE): boolean => url.startsWith("about:") || (!!base && url.startsWith(`${base}/`));

export type StoryMessage = { type: "ready" | "end" | "buy" | "later" | "close" | "error"; end?: boolean; message?: string };
const TYPES = ["ready", "end", "buy", "later", "close", "error"];

/** What the story told us (scripts/stories/app-bridge.js), or null for anything else. */
export function readStoryMessage(data: string): StoryMessage | null {
  try {
    const m = JSON.parse(data);
    return m && TYPES.includes(m.type) ? m : null;
  } catch {
    return null;
  }
}
