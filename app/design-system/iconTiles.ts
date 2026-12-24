import type { IconName } from "./components/Icon";
import type { SemanticColors } from "./semantic/roles";

export type IconTileKey = keyof SemanticColors["iconTile"];

/**
 * The colour behind each list row's icon (light scheme; one neutral on dark).
 * Fixed per icon, so a row keeps its colour, and chosen so that two rows that
 * stand next to each other never share one. `iconTiles.test.ts` checks that.
 */
const TILE: Partial<Record<IconName, IconTileKey>> = {
  // Settings
  sliders: "purple",
  lock: "blue",
  bell: "yellow",
  "bell-off": "yellow",
  "bar-chart-2": "green",
  "chart-column": "green",
  "help-circle": "coral",
  "life-buoy": "blue",
  "refresh-cw": "yellow",
  // Privacy
  search: "blue",
  users: "purple",
  heart: "coral",
  // Preferences
  mic: "coral",
  "volume-2": "blue",
  contrast: "yellow",
  "phone-vibrate": "purple",
  // Help and support
  mail: "blue",
  "message-circle": "green",
  "alert-triangle": "yellow",
  headphones: "purple",
  "message-square": "green",
  // Reminders
  target: "coral",
  wind: "blue",
  "book-open": "purple",
  award: "yellow",
  smile: "green",
  "edit-3": "blue",
  // Elsewhere
  "square-check": "yellow",
  "phone-call": "green",
};

export const iconTileFor = (icon: IconName): IconTileKey => TILE[icon] ?? "blue";
