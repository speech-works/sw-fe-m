/**
 * Raw color primitives — the ONLY file allowed to hold color hex literals.
 * Warm "Vivid" dark-first palette (locked rev-4). Nothing outside `semantic/`
 * should import these for color; screens consume semantic roles via useTheme().
 */
export const palette = {
  // Neutral "ink" ramp (warm) — dominant surfaces + text greys (dark scheme).
  ink: {
    canvas: "#141311",
    panel: "#1C1A17",
    card: "#24211B", // e1
    row: "#2E2A24",
    // A panel nested inside a card — see `paper.inset` for the full story. On ink
    // the nested step is a step DOWN from `row` (the card these sit in), which is
    // the value `ProgressDetail/insetSurface` already used, so promoting it to a
    // token changes nothing on this scheme.
    inset: "#24211B",
    skeleton: "#2E2A24", // = `row`, the value Skeleton already used on ink
    control: "#393430",
    sunken: "#0E0D0B",
    textPrimary: "#FFFFFF",
    textSecondary: "#ADA7A0",
    textTertiary: "#9E988F", // AA on card surfaces (≥4.5:1), still dimmer than secondary
    textDisabled: "#5C574F",
    // Unfilled part of a progress ring/bar — 3.17:1 on `row`, the card fill these
    // sit on. `control` (#393430) is only 1.16:1 there, which is why a partial
    // arc read as a floating crescent with no circle behind it. This is a
    // NON-TEXT contrast job (WCAG 1.4.11), so 3:1 is the target, not 4.5:1.
    track: "#7D766B",
    // The one bright card on ink (`surface.contrast`) and its two text cuts.
    contrast: "#FBF8F2",
    onContrast: "#26221C",
    onContrastMuted: "#57514A",
  },

  // The light scheme's neutrals, built as a mirror of `ink` (founder, 24 Dec
  // 2026): a plain white page, flat filled cards one step below it, and no
  // shadow, outline or gradient on a card. Colour comes only from the orange and
  // the art. The old cream page with near-white cards and beige controls read as
  // dull, and is gone.
  paper: {
    canvas: "#FFFFFF",
    // Every card, group and sheet.
    card: "#F4F2F0",
    // A panel nested inside a card goes back up to white.
    inset: "#FFFFFF",
    skeleton: "#E8E5E1",
    // Empty dots, empty day cells, bar tracks: visible on the page AND on a card.
    // A pressable control does not use this, see `surface.controlOnPage/OnCard`.
    control: "#DEDAD5",
    sunken: "#E8E5E1",
    textPrimary: "#141311", // the dark scheme's canvas, 16.6:1 on a card
    textSecondary: "#57534D",
    textTertiary: "#67625B", // 5.4:1 on a card; not for use on `control`
    textDisabled: "#A8A39C",
    // Unfilled part of a progress ring. Non-text, so 3:1, measured on a card.
    track: "#8A857D",
  },

  // Soft fills behind a list row's icon on the light scheme, each with its ink.
  // The dark scheme keeps one neutral tile.
  tile: {
    blue: { bg: "#D6E8FF", on: "#0E3A73" },
    green: { bg: "#D5F3DF", on: "#0F4A28" },
    yellow: { bg: "#FFE9A8", on: "#4A3500" },
    purple: { bg: "#E6DEFF", on: "#33237F" },
    coral: { bg: "#FFDDD6", on: "#6E1D12" },
  },

  // Shadow + border/scrim ink for the LIGHT scheme, a touch warm like the greys
  // above. Only things that float (a dialog, a floating button) cast a shadow.
  // `inkA` is that near-black ink at a given alpha.
  shadowWarm: "#2A2018",
  inkA: (a: number) => `rgba(42,32,24,${a})`,

  // Brand orange (kept). textOnLight = hue used AS text/link ink on a light surface.
  orange: {
    100: "#FFF0E5",
    200: "#FFDABF",
    300: "#FFB580",
    400: "#FF9040", // hero
    500: "#FF6B00", // pressed
    600: "#BF5000",
    700: "#803600",
    800: "#401B00",
    on: "#2A1505", // dark text on an orange fill (AA)
    textOnLight: "#B84700", // link/emphasis ink on the page and on cards (≥4.7:1)
  },

  // Energy accents. base = fill · on = dark text on fill · textOnDark = hue used AS
  // text on a dark surface · textOnLight = hue used AS text on a light surface ·
  // tint = 12% wash for soft chips/icon-bgs on INK.
  //
  // tintLight exists because a fill hue behaves differently on the two grounds
  // and a scheme-invariant value cannot be right on both:
  //
  //  · tintLight — 12% of a bright hue DARKENS toward the accent on ink (ΔE 11–17)
  //    but WASHES toward white on paper, and how much survives depends on the
  //    hue's own luminance (lime kept ΔE 10.0 of its 16.9, danger 9.1 of 11.4).
  //    The six accents therefore read as one family on ink and split into
  //    "visible" and "barely there" on paper. Each alpha below is tuned so the
  //    light chip carries the SAME perceived weight (ΔE) as its dark counterpart,
  //    capped by keeping `textOnLight` on it at AA. That cap is why success,
  //    warning, danger and info were deepened here (4.79–5.27:1 → 5.45–5.53:1 on
  //    the canvas): tuned against the BARE canvas they had no margin left, so the
  //    moment a chip put any wash under them they fell below 4.5. The two changes
  //    are one change — do not raise a tintLight without re-checking its cut.
  lime: { base: "#C8F750", on: "#20300A", textOnDark: "#C8F750", textOnLight: "#4E6E00", tint: "rgba(200,247,80,0.12)", tintLight: "rgba(200,247,80,0.20)" },
  purple: { base: "#8B7BF0", on: "#18123A", textOnDark: "#B5A8F5", textOnLight: "#5D4FC4", tint: "rgba(139,123,240,0.12)", tintLight: "rgba(139,123,240,0.16)" },
  success: { base: "#5BD98A", on: "#08351F", textOnDark: "#7DE6A3", textOnLight: "#1C703F", tint: "rgba(91,217,138,0.12)", tintLight: "rgba(91,217,138,0.20)" },
  warning: { base: "#FFC53D", on: "#3A2A00", textOnDark: "#FFD66B", textOnLight: "#875900", tint: "rgba(255,197,61,0.12)", tintLight: "rgba(255,197,61,0.21)" },
  danger: { base: "#FF5A5F", on: "#3A0608", textOnDark: "#FF9296", textOnLight: "#B43236", tint: "rgba(255,90,95,0.12)", tintLight: "rgba(255,90,95,0.16)" },
  info: { base: "#5B9DF9", on: "#06203F", textOnDark: "#8FBEFF", textOnLight: "#265EBC", tint: "rgba(91,157,249,0.12)", tintLight: "rgba(91,157,249,0.18)" },

  // Category hues (muted; legible as icon-tint on the card surface). on = dark text
  // on a full fill.
  category: {
    reading: { base: "#5FB3AB", on: "#06302C" }, // teal
    breathing: { base: "#A2B57E", on: "#1E2A0E" }, // sage
    mirror: { base: "#B084AA", on: "#2E1B2A" }, // plum
    exposure: { base: "#C9805F", on: "#3A1B0E" }, // terracotta
    fun: { base: "#D6B86F", on: "#3A2C0A" }, // sand
    realLife: { base: "#CB8398", on: "#2E1119" }, // rose (hero full-fill)
  },

  // Input surfaces (slightly distinct from the ink/paper ramps).
  inputBg: "#201E1A",
  inputBorder: "#423D37",
  inputBgLight: "#FFFFFF",
  inputBorderLight: "#D5D0C9",

  /* Premium tier — a deliberately distinct gold-on-obsidian identity (NOT the
     orange system). Scoped to the surfaces that sell: the paywall, the
     membership row, the upsell card.

     ── IT WAS GOLD ON SLATE, AND THE SLATE WAS THE PROBLEM ──────────────────
     `slate` / `slateMid` were #0F172A / #1E293B, a navy. Gold is a yellow, so
     every tinted layer the tier draws (a 12% gold wash over the ground, a gold
     glow, a warm sheen) was a warm colour composited onto a cool one, and the
     result of that is olive. The workarounds are still visible in the history
     of this file's consumers: the paywall's wash note explains at length why it
     had to stop being the accent, because gold over navy went muddy.

     Obsidian is the same idea without the fight. #12100B is a near-black
     carrying the app's own warmth, #221D12 is a bronze rather than a blue-grey,
     and gold measures 8.90:1 on the ground — BETTER than the 8.35:1 it managed
     on the navy, so nothing legible got less legible in the move.

     ── WHY THE KEYS ARE ROLES AND NOT COLOURS ───────────────────────────────
     `slate` was a name that could go wrong, and did: for one commit this held
     a brown called `slate`. `ground` / `groundMid` / `onGround` say what the
     value is FOR, so the next hue change is a value edit and not a rename. */
  premium: {
    /** The tier's ground. Scheme-invariant: see the semantic `premium` block. */
    ground: "#12100B",
    /** One step up from the ground — a wash, a raised plate, a gradient's far stop. */
    groundMid: "#221D12",
    gold: "#D4AF37",
    goldDeep: "#996515",
    goldTint: "rgba(212,175,55,0.15)",
    // Ink for text/icons ON a gold fill. The ground is the tier's own dark, and
    // it measures 10.1:1 on `gold` — white was 2.10:1, which is the same
    // dark-on-bright rule the rest of the app already follows.
    onGold: "#12100B",
    goldBorder: "rgba(212,175,55,0.3)",
    cyan: "#22D3EE",
    purple: "#8B5CF6",
  },

  white: "#FFFFFF",
  black: "#000000",
  whiteA: (a: number) => `rgba(255,255,255,${a})`,
  blackA: (a: number) => `rgba(0,0,0,${a})`,
  orangeA: (a: number) => `rgba(255,144,64,${a})`,
  paperA: (a: number) => `rgba(255,255,255,${a})`, // light material/capsule translucency
} as const;

export type Palette = typeof palette;
