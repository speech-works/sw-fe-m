/**
 * When a pull on a bottom sheet counts, and when it closes the sheet. Pure, so every rule is tested (sheetPull.test.ts).
 *
 * A pull never starts from content that scrolls, or while someone types: a list, a time wheel or a text field inside a
 * sheet must keep working exactly as if the pull did not exist. So it starts from the top strip (the bar, or the header
 * row), plus the first lines below the bar when nothing in the sheet scrolls and the keyboard is down.
 */
/** The bar and the space around it: at least a full touch target. */
export const BAR_ZONE = 44;
/** The title line under the bar. */
const TITLE_ZONE = 56;
/** Below this a finger is tapping, not pulling. */
const SLOP = 8;
const FLICK = 0.6; // px per ms
const CLOSE_AT = 120;

export interface PullPlace {
  /** Where the finger went down, from the top edge of the sheet. */
  fromTop: number;
  /** Height of the header row, or 0 for a sheet with the bar. */
  header: number;
  scrolls: boolean;
  typing: boolean;
}

export function inPullZone({ fromTop, header, scrolls, typing }: PullPlace): boolean {
  if (fromTop < 0) return false;
  if (header > 0) return fromTop <= header;
  return fromTop <= BAR_ZONE + (scrolls || typing ? 0 : TITLE_ZONE);
}

/** One finger, clearly downward: not a tap that wobbles, not a sideways swipe. */
export const isPull = (dx: number, dy: number, fingers: number) =>
  fingers === 1 && dy >= SLOP && dy >= Math.abs(dx) * 1.5;

/** Let go low, or flick down: it closes. Moving back up as you let go always keeps it. */
export function pullCloses(dy: number, vy: number, sheetHeight: number): boolean {
  if (vy < -0.1) return false;
  if (vy >= FLICK && dy > SLOP * 2) return true;
  return dy >= Math.min(CLOSE_AT, sheetHeight * 0.35);
}
