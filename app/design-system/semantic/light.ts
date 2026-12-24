import { palette as p } from "../primitives/palette";
import { SemanticColors } from "./roles";

/**
 * Light "Vivid" scheme: the dark scheme's rules, mirrored. A plain page, flat
 * filled cards, controls one step off whatever they sit on, a black tab bar.
 * Bright fills (orange, accents, category hues) keep their dark "on" inks in
 * both schemes, so anything built dark-on-bright flips for free. Colored text on
 * the ground uses the darker textOnLight cuts. `utils/schemeAudit` checks every
 * pairing.
 *
 * No shadow, outline or gradient draws a card here; the fill does. The `*Edge`
 * roles are therefore off, as they are on ink.
 */
export const lightColors: SemanticColors = {
  background: { canvas: p.paper.canvas, raised: p.paper.card, sunken: p.paper.canvas },
  surface: {
    default: p.paper.card,
    elevated: p.paper.card,
    row: p.paper.card,
    rowSelected: p.orange[400],
    inset: p.paper.inset,
    nestedCard: p.white,
    skeleton: p.paper.skeleton,
    control: p.paper.control,
    controlOnPage: p.paper.card,
    controlOnCard: p.white,
    track: p.paper.track,
    inverse: p.white,
    // Black card on the white page.
    contrast: p.ink.panel,
    material: p.paperA(0.85),
    // A white disc still needs an edge where it stands on the white page.
    discEdge: p.inkA(0.16),
  },
  border: {
    // Faint on purpose, the same weight as on ink: the fill draws the card, so
    // these only divide rows and give a small control a crisp rim.
    hairline: p.inkA(0.06),
    default: p.inkA(0.06),
    strong: p.inkA(0.1),
    mark: p.paper.track,
    // orange[400/500] miss the 3:1 non-text bar on paper; 600 clears it.
    selected: p.orange[600],
    focus: p.orange[600],
  },
  text: {
    primary: p.paper.textPrimary,
    secondary: p.paper.textSecondary,
    tertiary: p.paper.textTertiary,
    disabled: p.paper.textDisabled,
    inverse: p.orange.on,
    onInverse: p.ink.canvas,
    onContrast: p.ink.textPrimary,
    onContrastMuted: p.ink.textSecondary,
    link: p.orange.textOnLight,
    accent: p.orange.textOnLight,
  },
  action: {
    primary: p.orange[400],
    primaryPressed: p.orange[500],
    primaryTint: p.orangeA(0.12),
    primaryEdge: "transparent",
    onPrimary: p.orange.on,
    secondary: p.white,
    onSecondary: p.paper.textPrimary,
    disabledBg: p.paper.sunken,
    disabledText: p.paper.textDisabled,
  },
  accent: {
    lime: p.lime.base,
    purple: p.purple.base,
    success: p.success.base,
    warning: p.warning.base,
    danger: p.danger.base,
    info: p.info.base,
  },
  accentOn: {
    lime: p.lime.on,
    purple: p.purple.on,
    success: p.success.on,
    warning: p.warning.on,
    danger: p.danger.on,
    info: p.info.on,
  },
  // Per-accent alphas, not the shared 12%: on paper a flat wash keeps a
  // different amount of each hue, so one number splits the family into
  // "visible" and "barely there". See `tintLight` in palette.ts.
  accentTint: {
    lime: p.lime.tintLight,
    purple: p.purple.tintLight,
    success: p.success.tintLight,
    warning: p.warning.tintLight,
    danger: p.danger.tintLight,
    info: p.info.tintLight,
  },
  accentText: {
    lime: p.lime.textOnLight,
    purple: p.purple.textOnLight,
    success: p.success.textOnLight,
    warning: p.warning.textOnLight,
    danger: p.danger.textOnLight,
    info: p.info.textOnLight,
  },
  accentEdge: {
    lime: "transparent",
    purple: "transparent",
    success: "transparent",
    warning: "transparent",
    danger: "transparent",
    info: "transparent",
  },
  feedback: {
    success: p.success.base,
    warning: p.warning.base,
    danger: p.danger.base,
    info: p.info.base,
    successText: p.success.textOnLight,
    warningText: p.warning.textOnLight,
    dangerText: p.danger.textOnLight,
    infoText: p.info.textOnLight,
  },
  // Lighter than the ink scheme's 0.62: on a white page that weight would be a jolt.
  overlay: { scrim: p.inkA(0.32), pressed: p.orangeA(0.2) },
  input: {
    bg: p.inputBgLight,
    border: p.inputBorderLight,
    borderFocus: p.orange[600],
    placeholder: p.paper.textTertiary,
    error: p.danger.textOnLight,
  },
  nav: {
    // The black bar is this scheme's one strong anchor, the same bar as on ink.
    capsule: p.ink.panel,
    activePill: p.orange[400],
    onActive: p.orange.on,
    inactive: p.ink.textSecondary,
    inactiveInline: p.paper.textTertiary,
    badge: p.danger.base,
  },
  accentGraphic: p.orange[400],
  iconTile: p.tile,
  category: {
    reading: p.category.reading.base,
    breathing: p.category.breathing.base,
    mirror: p.category.mirror.base,
    exposure: p.category.exposure.base,
    fun: p.category.fun.base,
    realLife: p.category.realLife.base,
  },
  categoryOn: {
    reading: p.category.reading.on,
    breathing: p.category.breathing.on,
    mirror: p.category.mirror.on,
    exposure: p.category.exposure.on,
    fun: p.category.fun.on,
    realLife: p.category.realLife.on,
  },
  categoryEdge: {
    reading: "transparent",
    breathing: "transparent",
    mirror: "transparent",
    exposure: "transparent",
    fun: "transparent",
    realLife: "transparent",
  },
  // See the note in dark.ts — `stamina` tracks the hue Energy actually renders
  // (brand orange), not the blue it used to claim. Kept in sync across schemes.
  gamification: { xp: p.lime.base, streak: p.orange[400], stamina: p.orange[400], gold: p.warning.base },
  premium: {
    // Scheme-INVARIANT on purpose: the premium tier is gold-on-obsidian in both
    // schemes (same reason `UpsellModal` reaches for `elevationDark`).
    ground: p.premium.ground,
    groundMid: p.premium.groundMid,
    gold: p.premium.gold,
    goldDeep: p.premium.goldDeep,
    goldTint: p.premium.goldTint,
    goldBorder: p.premium.goldBorder,
    onGold: p.premium.onGold,
    // Ink FOR the ground, and invariant like the ground it sits on. Without this
    // a caller reaches for `text.primary`, which is white on ink and near-black
    // on paper — so a premium surface built once renders correctly in one
    // scheme and as dark-on-obsidian in the other. The ground does not change with
    // the scheme, so neither may its ink.
    onGround: p.white,
    onGroundMuted: p.ink.textSecondary,
    orbCyan: p.premium.cyan,
    orbPurple: p.premium.purple,
  },
  shadow: p.shadowWarm, // warm-brown shadow, not cold #000 — shares the paper's temperature
};
