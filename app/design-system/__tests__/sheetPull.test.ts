import { BAR_ZONE, inPullZone, isPull, pullCloses, type PullPlace } from "../sheetPull";

const at = (p: Partial<PullPlace> = {}) => inPullZone({ fromTop: 20, header: 0, scrolls: false, typing: false, ...p });

describe("where a pull can start", () => {
  it("on the bar, always", () => {
    expect(at()).toBe(true);
    expect(at({ scrolls: true })).toBe(true);
    expect(at({ typing: true })).toBe(true);
  });
  it("on the title line, when nothing scrolls and nobody types", () => {
    expect(at({ fromTop: BAR_ZONE + 30 })).toBe(true);
    expect(at({ fromTop: BAR_ZONE + 30, scrolls: true })).toBe(false);
    expect(at({ fromTop: BAR_ZONE + 30, typing: true })).toBe(false);
  });
  it("never on the content further down, nor above the sheet", () => {
    expect(at({ fromTop: 200 })).toBe(false);
    expect(at({ fromTop: -5 })).toBe(false);
  });
  it("only on the header row of a sheet with a header", () => {
    expect(at({ header: 60, fromTop: 50 })).toBe(true);
    expect(at({ header: 60, fromTop: 70 })).toBe(false);
  });
});

describe("what counts as a pull", () => {
  it("one finger going down", () => expect(isPull(0, 12, 1)).toBe(true));
  it("not a tap that wobbles", () => expect(isPull(0, 4, 1)).toBe(false));
  it("not up, not sideways, not two fingers", () => {
    expect(isPull(0, -30, 1)).toBe(false);
    expect(isPull(20, 12, 1)).toBe(false);
    expect(isPull(0, 12, 2)).toBe(false);
  });
});

describe("what closes it", () => {
  it("letting go low", () => expect(pullCloses(130, 0, 500)).toBe(true));
  it("a short sheet needs less", () => expect(pullCloses(75, 0, 200)).toBe(true));
  it("a flick", () => expect(pullCloses(30, 1.2, 500)).toBe(true));
  it("not a small pull", () => expect(pullCloses(50, 0.1, 500)).toBe(false));
  it("not when moving back up", () => expect(pullCloses(200, -0.5, 500)).toBe(false));
});
