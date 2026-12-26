import { isSwipe } from "../useTap";

describe("isSwipe", () => {
  it("knows a swipe from a tap that shakes a little", () => {
    expect(isSwipe(1300, 800)).toBe(true);
    expect(isSwipe(300, 420)).toBe(true);
    expect(isSwipe(300, 306)).toBe(false);
  });

  it("lets a screen reader press, which has no finger", () => {
    expect(isSwipe(null, 300)).toBe(false);
    expect(isSwipe(300, undefined)).toBe(false);
  });
});
