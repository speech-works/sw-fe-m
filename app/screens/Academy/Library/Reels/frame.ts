/** Where the video sits on the screen. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Wider than this and the captions or the name card, which are in the picture, reach the edge. */
const WIDEST = 1.18;
/** Nobody sees a picture that is this much taller than it was. */
const TALLER = 1.06;

/**
 * Real video down to the last row of the screen, so that nothing has to be added below it.
 * A tall video fills the screen. The name card is nearer to its side, so less is cut off on the left.
 * A 4:5 one stands on the bottom of the screen, with its own wall above.
 */
export function videoFrame(
  tall: boolean,
  width: number,
  height: number,
): Frame {
  if (tall) {
    const videoWidth = Math.min(
      width * WIDEST,
      Math.max(width, (height * 9) / 16),
    );
    const own = (videoWidth * 16) / 9;
    return {
      x: (width - videoWidth) * 0.42,
      y: 0,
      width: videoWidth,
      height: Math.max(own, Math.min(own * TALLER, height)),
    };
  }
  // The wall above it is 620 for a video 1280 high.
  const videoHeight = Math.max(width * 1.65, height / 1.45);
  const videoWidth = videoHeight * 0.8;
  return {
    x: (width - videoWidth) / 2,
    y: height - videoHeight,
    width: videoWidth,
    height: videoHeight,
  };
}
