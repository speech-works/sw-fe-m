import type { FxSpot } from "../../../../../components/Pip/fx/fitFx";
import { MOMENT_FX } from "../../../../../components/Pip/fx/momentFx";
import type { FxEffect } from "../../../../../components/Pip/fx/types";

/**
 * Where a moment's props stand on the practice ending. Most were drawn under
 * him, and here that is the title and the buttons, so each one has its own
 * place: beside him on the sheet's edge, or over his head. doneProps.test.ts
 * checks every version of every moment on small and large phones.
 *
 * A spot is "his place in the design" (see fitFx.ts): a larger `size` makes the
 * props smaller, and moving the spot moves the props the other way.
 */
const BESIDE_HIM: Record<string, FxSpot> = {
  "pd-todo-check": { x: 178, y: 357, size: 483 },
  "pe-bookmark": { x: 149, y: 287, size: 483 },
  "lu-ladder": { x: 40, y: 309, size: 435 },
};
const STARS_OVER_HEAD: FxSpot = { x: 13, y: 643, size: 365 };
/** Over his head. It needs a high ceiling, so a small phone plays the star row instead. */
const BLOCK: FxSpot = { x: 75, y: 250, size: 240 };
/** The same place on the sheet's edge, but a shorter ladder. */
const SHORT_LADDER: FxSpot = { x: 40, y: 234, size: 544 };
/** Free height over his head, in his widths, that the block and the full ladder need. */
const HIGH_CEILING = 0.75;

export function placeProps(played: FxEffect, headRoom: number): { effect: FxEffect; spot: FxSpot | undefined } {
  const low = headRoom < HIGH_CEILING;
  const stars = MOMENT_FX["level-up"].find((e) => e.id === "lu-star-row");
  const effect = low && played.id === "lu-bonus-block" && stars ? stars : played;
  if (effect.id === "lu-star-row") {
    // Its glitter fills the width of the screen where it was drawn, which is the buttons here.
    return {
      effect: { ...effect, emitters: effect.emitters.filter((e) => e.kind !== "twinkle") },
      spot: STARS_OVER_HEAD,
    };
  }
  if (effect.id === "lu-bonus-block") return { effect, spot: BLOCK };
  if (effect.id === "lu-ladder" && low) return { effect, spot: SHORT_LADDER };
  return { effect, spot: BESIDE_HIM[effect.id] };
}
