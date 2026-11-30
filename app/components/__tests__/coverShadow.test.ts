import { coverShadowSource } from "../ProgramCoverArt";

describe("cover shadow pictures (Android, memory profile M1)", () => {
  it("every cover size in the app has its own picture, and other widths take the nearest", () => {
    const soft = [56, 64, 84, 129, 144, 148, 180].map(w => coverShadowSource("soft", w));
    expect(new Set(soft).size).toBe(7);                          // one picture per size, none shared by mistake
    expect(coverShadowSource("soft", 150)).toBe(coverShadowSource("soft", 148));
    expect(coverShadowSource("soft", 30)).toBe(coverShadowSource("soft", 56));
    expect(coverShadowSource("lifted", 220)).not.toBe(coverShadowSource("lifted", 184));
    expect(coverShadowSource("lifted", 300)).toBe(coverShadowSource("lifted", 220));
  });
});
