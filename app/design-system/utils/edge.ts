import { StyleSheet, ViewStyle } from "react-native";
import { SemanticColors } from "../semantic/roles";

/**
 * The boundary of a FILLED object, as a style fragment.
 *
 * Both schemes are flat now (founder, 24 Dec 2026): a bright fill draws its own
 * shape, so every `*Edge` role is `"transparent"`, except `discEdge`, the thin rim
 * of a white disc on the white page.
 *
 * These helpers return `{}` rather than a transparent 1px border on dark, so no
 * layout changes and nothing pays for a border it does not draw.
 *
 *   <View style={[styles.fill, { backgroundColor: fill }, accentEdge(colors, "info")]} />
 */
const edgeOf = (color: string, hairline?: boolean): ViewStyle =>
  color === "transparent"
    ? {}
    : { borderWidth: hairline ? StyleSheet.hairlineWidth : 1, borderColor: color };

/** Edge for a filled `accent.*` surface. */
export const accentEdge = (
  colors: SemanticColors,
  key: keyof SemanticColors["accentEdge"],
  hairline?: boolean,
): ViewStyle => edgeOf(colors.accentEdge[key], hairline);

/** Edge for a filled `category.*` tile. */
export const categoryEdge = (
  colors: SemanticColors,
  key: keyof SemanticColors["categoryEdge"],
  hairline?: boolean,
): ViewStyle => edgeOf(colors.categoryEdge[key], hairline);

/** Edge for a filled `action.primary` (orange) surface. */
export const primaryEdge = (colors: SemanticColors, hairline?: boolean): ViewStyle =>
  edgeOf(colors.action.primaryEdge, hairline);

/**
 * Edge for a BRIGHT DISC on the neutral ground — an icon housing, a glyph
 * avatar, a switch thumb. Not for a disc on a coloured fill: white on colour
 * already has a boundary, and this would just be chrome.
 */
export const discEdge = (colors: SemanticColors, hairline = true): ViewStyle =>
  edgeOf(colors.surface.discEdge, hairline);

/**
 * Edge for an arbitrary, computed fill (a threaded accent hex with no token
 * behind it). Returns `{}` on ink. On paper it borrows the neutral hairline.
 */
export const computedFillEdge = (colors: SemanticColors, hairline?: boolean): ViewStyle =>
  colors.surface.discEdge === "transparent" ? {} : edgeOf(colors.border.strong, hairline);
