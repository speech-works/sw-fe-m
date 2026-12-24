import { palette as p } from "./palette";

/**
 * Gradient tokens — the "Vivid" identity. The app already uses LinearGradient in
 * ~100 places; these centralize the recipes so every gradient is on-brand and
 * swappable. Each token is a `colors` ramp + a direction (start→end, 0..1 unit
 * square). Decorative gradients (sunrise/aurora/meadow) are for hero moments;
 * scrims/fades dissolve content into the canvas; sheen is a glossy top highlight.
 *
 * Brand/decorative/premium ramps are mode-invariant. Canvas-relative ramps
 * (fade, scrimDown/Up, sheen) have light overrides in `schemeGradients` below —
 * the `Gradient` component resolves per scheme, consumers stay token-only.
 */
export type GradientToken = {
  colors: readonly [string, string, ...string[]];
  start: { x: number; y: number };
  end: { x: number; y: number };
  locations?: readonly [number, number, ...number[]];
};

const diagonal = { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } };
const vertical = { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } };

export const gradients = {
  // Brand — the orange CTA / hero fill.
  brand: { colors: [p.orange[400], p.orange[500]], ...diagonal },
  brandSoft: { colors: [p.orange[300], p.orange[400]], ...diagonal },

  // Decorative energy duos — hero cards, celebration moments.
  sunrise: { colors: [p.orange[400], p.danger.base], ...diagonal },
  aurora: { colors: [p.purple.base, p.info.base], ...diagonal },
  meadow: { colors: [p.lime.base, p.success.base], ...diagonal },

  // Surface fade — softens a section into the canvas.
  fade: { colors: [p.ink.panel, p.ink.canvas], ...vertical },

  // Page content dissolving fully into the canvas, for a footer that sits on it.
  canvasFade: { colors: ["rgba(20,19,17,0)", p.ink.canvas], ...vertical },

  // Scrims over imagery (keep text legible). Transparent end uses the matching
  // RGBA so iOS doesn't fade through black.
  scrimDown: { colors: ["rgba(20,19,17,0)", "rgba(10,9,7,0.88)"], ...vertical },
  scrimUp: { colors: ["rgba(10,9,7,0.7)", "rgba(20,19,17,0)"], ...vertical },

  // Glossy top highlight for elevated chrome.
  sheen: { colors: [p.whiteA(0.1), p.whiteA(0)], ...vertical },

  // Premium tier (BuyPro) — obsidian container + metallic-gold CTA.
  premiumGround: { colors: [p.premium.ground, p.premium.groundMid, p.premium.ground], ...diagonal },
  premiumGold: { colors: [p.premium.gold, p.premium.goldDeep], ...diagonal },
} as const satisfies Record<string, GradientToken>;

export type GradientName = keyof typeof gradients;

const flat = (color: string): GradientToken => ({ colors: [color, color], ...vertical });

/**
 * Per-scheme overrides for canvas-relative gradients. Only tokens whose ramp
 * references the neutral ground, or that is decorative, need a light variant;
 * the premium ones fall
 * through to the base recipe. Transparent ends use the matching paper RGBA so
 * iOS doesn't fade through black.
 */
export const schemeGradients: Record<"dark" | "light", Partial<Record<GradientName, GradientToken>>> = {
  dark: {},
  light: {
    fade: { colors: [p.paper.card, p.paper.canvas], ...vertical },
    canvasFade: { colors: ["rgba(255,255,255,0)", p.paper.canvas], ...vertical },
    scrimDown: { colors: ["rgba(255,255,255,0)", "rgba(255,255,255,0.92)"], ...vertical },
    scrimUp: { colors: ["rgba(255,255,255,0.8)", "rgba(255,255,255,0)"], ...vertical },
    sheen: { colors: [p.whiteA(0.5), p.whiteA(0)], ...vertical },

    // The light scheme is flat (founder, 24 Dec 2026): the decorative ramps are
    // one solid colour there, our own orange first. Each keeps its dark ink at AA.
    brand: flat(p.orange[400]),
    brandSoft: flat(p.orange[400]),
    sunrise: flat(p.orange[400]),
    aurora: flat(p.purple.base),
    meadow: flat(p.success.base),
  },
};
