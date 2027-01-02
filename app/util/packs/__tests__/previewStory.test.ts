import AsyncStorage from "@react-native-async-storage/async-storage";
import { readdirSync } from "fs";
import { join } from "path";
import { PREVIEW_STORIES } from "../../../constants/previewStories";
import { isPreviewStoryUrl, nextPreviewStory, previewStoryPlayed, previewStoryUrl, readStoryMessage } from "../previewStory";

const BASE = "https://files.example/stories";
const all = Object.values(PREVIEW_STORIES).flat();

describe("preview stories", () => {
  beforeEach(() => AsyncStorage.clear());

  it("has all 14 stories, for all ten programs, each with its picture and a folder that gets built", () => {
    expect(all).toHaveLength(14);
    expect(Object.keys(PREVIEW_STORIES)).toHaveLength(10);
    expect(new Set(all.map((s) => s.id)).size).toBe(14);
    const pictures = readdirSync(join(__dirname, "../../../assets/story-cards"));
    for (const s of all) expect(pictures).toContain(`${s.id}.webp`);
    expect([...new Set(all.map((s) => s.folder))].sort()).toEqual([...require("../../../../scripts/stories/stories.json")].sort());
  });

  it("offers nothing without a file server, or for a program without a story", async () => {
    expect(await nextPreviewStory("panic_button", "")).toBeNull();
    expect(await nextPreviewStory("some_new_program", BASE)).toBeNull();
  });

  it("gives every story of a program its turn, then starts again", async () => {
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      const s = (await nextPreviewStory("bouncing_back", BASE))!;
      seen.push(s.id);
      await previewStoryPlayed("bouncing_back", s.id);
    }
    expect(seen).toEqual(["fable", "coffee", "tina", "penguins", "fable"]);
    expect((await nextPreviewStory("word_swap", BASE))!.id).toBe("dragon");
  });

  it("shows a story again when it was not played", async () => {
    await nextPreviewStory("word_swap", BASE);
    expect((await nextPreviewStory("word_swap", BASE))!.id).toBe("dragon");
  });

  it("survives broken storage", async () => {
    await AsyncStorage.setItem("preview_story_turn", "not json");
    expect((await nextPreviewStory("word_swap", BASE))!.id).toBe("dragon");
  });

  it("builds the address with the store's price", () => {
    const tina = all.find((s) => s.id === "tina")!;
    expect(previewStoryUrl(tina, "US$11.99", null, BASE)).toBe(`${BASE}/nina/index.html?s=a&price=US%2411.99`);
    expect(previewStoryUrl(tina, null, { top: 47.6, bottom: 0 }, BASE)).toBe(`${BASE}/nina/index.html?s=a&top=48&bottom=0`);
  });

  it("lets a story open only its own pages", () => {
    expect(isPreviewStoryUrl(`${BASE}/chair/last/`, BASE)).toBe(true);
    expect(isPreviewStoryUrl("https://files.example/stories.evil/x", BASE)).toBe(false);
    expect(isPreviewStoryUrl("https://elsewhere.example/", BASE)).toBe(false);
    expect(isPreviewStoryUrl("https://elsewhere.example/", "")).toBe(false);
  });

  it("reads only the messages it knows", () => {
    expect(readStoryMessage('{"type":"buy","end":true}')).toEqual({ type: "buy", end: true });
    for (const bad of ["", "null", "hello", '{"type":"charge"}', "[]"]) expect(readStoryMessage(bad)).toBeNull();
  });
});
