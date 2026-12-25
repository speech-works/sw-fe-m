/** Where the video sits on the screen. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Where the video ends and the floor picture begins. */
  floor: number;
}

/** A tall video fills the screen from the top. A 4:5 one stands on the floor, with its own wall above. */
export function videoFrame(tall: boolean, width: number, height: number, bottomInset: number): Frame {
  const lowest = height - bottomInset - 60;
  const videoHeight = tall ? Math.max((width * 16) / 9, height * 0.8) : (width * 1.25) / 0.8;
  const videoWidth = videoHeight * (tall ? 9 / 16 : 0.8);
  const floor = tall ? Math.min(videoHeight, lowest) : lowest;
  return { x: (width - videoWidth) / 2, y: tall ? 0 : floor - videoHeight, width: videoWidth, height: videoHeight, floor };
}
