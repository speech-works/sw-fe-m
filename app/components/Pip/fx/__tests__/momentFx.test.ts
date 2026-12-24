import { MOMENT_FX, momentFx, momentFxNow } from "../momentFx";
import { fitFx, screenAnchored } from "../fitFx";

describe("moment variants", () => {
  it("a low mood is never cheerful: no sparkles, no ding, one quiet sound at most", () => {
    const low = momentFxNow("mood-checkin", "low");
    expect(low.emitters.some(e => e.kind === "burst")).toBe(false);
    expect(low.emitters.some(e => e.shapes.includes("a2-mood-low"))).toBe(true);
    expect((low.sounds ?? []).length).toBeLessThanOrEqual(1);
    expect((low.pip ?? []).some(b => b.body === "hop" || b.face === "laugh")).toBe(false);
  });
  it("the empty-list snail has no loading dots or ticks", () => {
    const s = momentFxNow("waiting-empty", "snail");
    expect(s.emitters.some(e => e.shapes.includes("b2-dot"))).toBe(false);
    expect(s.sounds).toEqual([]);
  });
  it("the reminder bell is still up when its moment ends, and dozes from there", () => {
    const lastKey = (fx: ReturnType<typeof momentFxNow>, shape: string) =>
      fx.emitters.find(e => e.shapes.includes(shape))!.keys!.slice(-1)[0];
    const ask = momentFxNow("permission-ask", "ask"), doze = momentFxNow("permission-ask", "not-now");
    expect(lastKey(ask, "b2-bell").t).toBe(ask.ms);
    expect(lastKey(ask, "b2-bell").s).not.toBe(0);
    expect(lastKey(doze, "b2-bell-asleep").t).toBe(doze.ms);
    expect(lastKey(doze, "b2-bell-asleep").s).toBe(1);
    expect(doze.emitters.find(e => e.shapes.includes("b2-bell"))!.keys![0]).toMatchObject({ s: 1, r: lastKey(ask, "b2-bell").r });
  });
  it("level-up finals take turns, and every level is the same size", async () => {
    const a = await momentFx("level-up"), b = await momentFx("level-up"), c = await momentFx("level-up");
    expect(new Set([a.id, b.id, c.id]).size).toBe(3);
    for (const fx of [a, b, c]) expect(MOMENT_FX["level-up"]).toContain(fx);
  });
  it("back after days away: the bird brings a flower", () => {
    expect(momentFxNow("home-greeting", "away").emitters.some(e => e.shapes.includes("a2-flower"))).toBe(true);
  });
});

describe("fitFx", () => {
  const spot = { x: 75, y: 250, size: 240 };
  it("leaves an effect alone when Pip stands at its design spot on a 390 x 844 screen", () => {
    const fx = MOMENT_FX["permission-ask"][0];
    const cx = 75 + 120, cy = 250 + 240 * (322 / 372) * 0.42;
    expect(fitFx(fx, spot, { cx, cy, size: 240, W: 390, H: 844 })).toBe(fx);
  });
  it("moves Pip's props with him and keeps the screen's pieces", () => {
    const fx = MOMENT_FX["onboarding-done"][0];
    const out = fitFx(fx, spot, { cx: 195, cy: 337 + 100, size: 240, W: 390, H: 844 });
    fx.emitters.forEach((e, i) => {
      if (screenAnchored(e, spot)) expect(out.emitters[i]).toBe(e);
      else if (e.origin) expect(out.emitters[i].origin![1]).toBeCloseTo(e.origin[1] + 100 / 844, 3);
    });
  });
});
