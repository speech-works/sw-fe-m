import { fitFx } from "../../../../../../components/Pip/fx/fitFx";
import { MOMENT_FX } from "../../../../../../components/Pip/fx/momentFx";
import { placeProps } from "../doneProps";

/** Phones: the screen, the notch, the sheet's edge and his width, as measured on the simulator. */
const PHONES = [
  { name: "small", W: 375, H: 667, top: 59, edge: 341, size: 270 },
  { name: "small, three lines of text", W: 375, H: 667, top: 20, edge: 300, size: 270 },
  { name: "medium", W: 393, H: 852, top: 59, edge: 524, size: 283 },
  { name: "large", W: 402, H: 874, top: 62, edge: 546, size: 289 },
  { name: "largest", W: 440, H: 956, top: 62, edge: 628, size: 290 },
];
const effects = (["practice-done", "practice-ended-early", "level-up"] as const).flatMap((id) => MOMENT_FX[id]);
/** Light, not things: a flash may touch the sheet. */
const LIGHT = ["a2-ding", "p3-ripple", "sparkle"];
/** Things that lie flat, so they are much lower than they are wide. */
const FLAT = ["a2-hole", "a2-ground"];

describe("the props on the practice ending", () => {
  it("knows every version that can play", () => {
    for (const e of effects) expect([e.id, placeProps(e, 1).spot]).not.toContain(undefined);
  });

  describe.each(PHONES)("$name phone", ({ W, H, top, edge, size }) => {
    it.each(effects.map((e) => [e.id, e] as const))("%s stays under the clock, on the screen and off the sheet", (_id, raw) => {
      const h = Math.round((size * 322) / 372);
      const headTop = edge - (h - Math.round(h * 0.14));
      const { effect, spot } = placeProps(raw, (headTop - top) / size);
      const fitted = fitFx(effect, spot!, { cx: W / 2, cy: headTop + h * 0.42, size, W, H });
      for (const e of fitted.emitters) {
        // Glitter that falls through an area: that area ends above the buttons.
        if (e.area) expect(Math.max(e.area[1], e.area[3]) * H).toBeLessThanOrEqual(edge);
        const shape = String(e.shapes[0]);
        if (LIGHT.includes(shape) || !e.origin || !e.size) continue;
        const [x, y] = [e.origin[0] * W, e.origin[1] * H];
        const half = (e.size[1] * W) / 2;
        const tall = FLAT.includes(shape) ? half * 0.25 : half;
        expect({ shape, below: Math.round(Math.max(0, y + tall - edge - 8)) }).toEqual({ shape, below: 0 });
        expect({ shape, above: Math.round(Math.max(0, top - (y - tall) - 4)) }).toEqual({ shape, above: 0 });
        expect({ shape, left: Math.abs(Math.round(Math.min(0, x - half + 8))) }).toEqual({ shape, left: 0 });
        expect({ shape, right: Math.round(Math.max(0, x + half - W - 8)) }).toEqual({ shape, right: 0 });
      }
    });
  });
});
