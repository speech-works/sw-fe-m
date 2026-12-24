import { Platform, ViewStyle } from "react-native";
import { palette as p } from "./primitives/palette";
import { withAlpha } from "./utils/color";

/**
 * Elevation = surface step (applied via surface.* role) + hairline border
 * (border.hairline role) + an optional shadow for true overlays only. These
 * objects add ONLY the shadow; the component supplies the surface bg +
 * hairline. iOS shadow* is paired with Android `elevation`.
 *
 * Shadows are per-scheme: dark needs heavy opacity to read against near-black;
 * light needs soft, low-alpha shadows or every card looks smudged. Components
 * should consume `useTheme().elevation` (scheme-aware). The plain `elevation`
 * export below aliases the DARK set for legacy static imports — new code must
 * not add static imports.
 */
export const elevationDark = {
  e0: {} as ViewStyle,
  e1: {} as ViewStyle, // surface.card + border.hairline (no shadow on dark)
  e2: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  } as ViewStyle,
  e3: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.55,
    shadowRadius: 32,
    elevation: 12,
  } as ViewStyle,
} as const;

/**
 * Android below API 28 has no box-shadow drawable at all: RN's
 * `OutsetBoxShadowDrawable` is gated on 28, and `setBoxShadow` silently drops
 * the layer below it. Those two versions fall back to bare `elevation`.
 *
 * Nothing regresses there. `shadowColor` is API 28+ too (it lands on
 * `setOutlineSpotShadowColor`), so on 26-27 the warm tint was never applied
 * either — the shadow was already the platform's default black.
 */
const androidLegacyShadow =
  Platform.OS === "android" && Number(Platform.Version) < 28;

/**
 * Only something that FLOATS casts a shadow on the light scheme: a dialog or a
 * floating button (e3, `castShadow`). A card is drawn by its fill. The shadow has
 * two layers, a tight contact one and a broad ambient one; a single blur reads as
 * a smudge.
 *
 * BOTH PLATFORMS TAKE `boxShadow` (RN 0.76+, New Architecture, which this app
 * runs). Android used to keep `elevation` + `shadowColor` here, on the reasoning
 * that the platform's own shadow beat betting on boxShadow parity across OEM
 * ROMs. That reasoning was backwards, and it shipped a visible bug:
 *
 *   `shadowOffset`, `shadowOpacity` and `shadowRadius` are iOS-only props.
 *   Android reads `shadowColor` and nothing else, so `shadowOpacity: 0.1` was
 *   discarded and `p.shadowWarm` (#2A2018, FULLY OPAQUE) went straight to
 *   `setOutlineSpotShadowColor`. Every elevated surface on paper/Android drew
 *   its shadow at 100% of a near-black brown instead of the intended 7-16% —
 *   ~10x too heavy, which reads as a hard dark cut hugging the shape rather
 *   than a shadow. Most obvious on the small round controls (the header back
 *   button), where a tight opaque ring has nowhere to diffuse.
 *
 * `boxShadow` fixes it at the root because the alpha is IN the colour, so
 * there is no iOS-only prop left to drop. It is also the more portable of the
 * two: `OutsetBoxShadowDrawable` is RN drawing to a Canvas identically on every
 * device, whereas `elevation` is the part the OEM ROM controls. And it resolves
 * `borderRadius` (`drawShadowRoundRect`), so the shadow traces the circle.
 */
export const elevationLight = {
  e0: {} as ViewStyle,
  // Cards are drawn by their fill, as on ink. No shadow (founder, 24 Dec 2026).
  e1: {} as ViewStyle,
  e2: {} as ViewStyle,
  e3: (androidLegacyShadow
    ? { elevation: 12 }
    : {
        boxShadow: `0px 2px 4px ${p.inkA(0.08)}, 0px 20px 40px ${p.inkA(0.15)}`,
      }) as ViewStyle,
} as const;

/** @deprecated static alias of the dark set — consume `useTheme().elevation` instead. */
export const elevation = elevationDark;

export type ElevationLevel = keyof typeof elevationDark;

export interface CastShadowSpec {
  /** Vertical offset in dp. Horizontal is always 0 — nothing here is side-lit. */
  y?: number;
  /**
   * CSS blur radius in dp. NOT the same number as the legacy `shadowRadius`:
   * UIKit's radius is the Gaussian sigma, CSS's is roughly twice that, so a
   * `shadowRadius: 8` becomes `blur: 16`. Convert, don't copy.
   */
  blur: number;
  /** 0-1. Folded INTO the colour — that is the whole point of this helper. */
  alpha: number;
  /** Android < 28 only, where there is no shadow drawable to draw into. */
  elevation: number;
}

/**
 * A shadow whose COLOUR is only known at render time — a theme role
 * (`colors.shadow`) or an accent threaded in from a card — so it can't be one of
 * the static `elevation*` levels above.
 *
 * Reach for this anywhere you were about to hand-write `shadowColor` +
 * `shadowOpacity`. That pairing is the bug documented on `elevationLight`:
 * `shadowOpacity` is iOS-only, so Android takes the colour at FULL strength.
 * Here the alpha is folded into the colour, which both platforms honour.
 */
export const castShadow = (color: string, spec: CastShadowSpec): ViewStyle =>
  androidLegacyShadow
    ? { elevation: spec.elevation }
    : {
        boxShadow: `0px ${spec.y ?? 0}px ${spec.blur}px ${withAlpha(color, spec.alpha)}`,
      };

/**
 * Cancels a `castShadow` further up a composed style array (a disabled state
 * over an enabled base). `shadowOpacity: 0` no longer does this — it was always
 * an iOS-only prop, and there is no `shadowOpacity` left to zero.
 */
export const noShadow: ViewStyle = androidLegacyShadow
  ? { elevation: 0 }
  : { boxShadow: [] };
