/** Slower than this looks like a fault. */
const SLOWEST = 0.35;

/** How fast the video runs at `t`: slower in a silence that is too short, so it lasts longer. */
export function calmRate(
  calm: [number, number, number][] | undefined,
  t: number,
): number {
  const here = calm?.find(([from, to]) => t >= from && t < to);
  if (!here) return 1;
  const [from, to, more] = here;
  return Math.max(SLOWEST, (to - from) / (to - from + more));
}
