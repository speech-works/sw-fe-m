import { needRows } from "../needs";

const s = (id: string, activityType: string, title: string, extra = {}) =>
  ({ id, activityType, title, contentType: "COGNITIVE_PRACTICE", description: "", priority: 1, difficulty: "EASY", ...extra }) as any;

describe("what do you need now?", () => {
  it("puts the need first and the activity under it", () => {
    expect(needRows([s("a", "MEDITATION", "5-4-3-2-1 Grounding"), s("b", "POEM", "Hope")])).toEqual([
      { key: "a", label: "To slow down", hint: "5-4-3-2-1 Grounding" },
      { key: "b", label: "Something gentle", hint: "Hope" },
    ]);
  });
  it("keeps every activity, even one it has no need for or a repeat", () => {
    const rows = needRows([s("a", "POEM", "One"), s("b", "QUOTE", "Two"), s("c", "NEW_KIND", "Three")]);
    expect(rows.map((r) => r.label)).toEqual(["Something gentle", "Two", "Three"]);
  });
  it("keeps the sound a practice is about", () => {
    expect(needRows([s("a", "STORY", "Fox", { dominantPhoneme: "f" })])[0].hint).toBe("Fox, sound /f/");
  });
});
