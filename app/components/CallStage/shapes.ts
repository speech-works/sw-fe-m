/** The soft shapes of the calling screen. Pure, and safe to run on the UI thread. */

/** A smooth closed line through `n` points round the middle. */
export const closed = (mid: number, n: number, radiusAt: (a: number) => number): string => {
  "worklet";
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = radiusAt(a);
    xs.push(mid + r * Math.cos(a));
    ys.push(mid + r * Math.sin(a));
  }
  let path = `M${((xs[n - 1] + xs[0]) / 2).toFixed(2)} ${((ys[n - 1] + ys[0]) / 2).toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    path += `Q${xs[i].toFixed(2)} ${ys[i].toFixed(2)} ${((xs[i] + xs[j]) / 2).toFixed(2)} ${((ys[i] + ys[j]) / 2).toFixed(2)}`;
  }
  return `${path}Z`;
};

/** The shape behind a person. It bulges softly, but stays round where the shoulders meet it. */
export const blobPath = (mid: number, r: number, amp: number, t: number, voice: number): string => {
  "worklet";
  return closed(mid, 64, (a) => {
    "worklet";
    let d = Math.abs(a - Math.PI / 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    const q = Math.min(1, Math.max(0, (d - 0.95) / 0.6));
    const wave = 0.55 + 0.27 * Math.sin(3 * a + t * 0.9 + 0.6) + 0.18 * Math.sin(2 * a - t * 0.7);
    return r + q * q * (3 - 2 * q) * amp * wave * (1 + voice * 0.7);
  });
};

/** The user's words in the big button. `soft` 0 is a plain circle. */
export const wordsPath = (mid: number, r: number, soft: number, t: number, voice: number): string => {
  "worklet";
  const amp = soft * (3 + voice * 1.6);
  return closed(mid, 48, (a) => {
    "worklet";
    return (
      r + soft * voice * 4 + amp * (0.6 * Math.sin(3 * a + t * 1.6 + 0.4) + 0.4 * Math.sin(2 * a - t * 1.2 + 1))
    );
  });
};

/** What the five bars look like when the words are said and held. */
const HELD = [0.36, 0.74, 1, 0.62, 0.32];
const BAR_GAP = 9.5;

/** Five upright bars. They move with the voice, then hold still: the words are kept. */
export const barsPath = (mid: number, t: number, voice: number, held: number): string => {
  "worklet";
  let path = "";
  for (let i = 0; i < 5; i++) {
    const live = voice * (0.45 + 0.55 * Math.abs(Math.sin(t * 7.5 + i * 1.7)));
    const half = 1.2 + 14 * Math.min(1, Math.max(live, held * HELD[i] * 0.72 * (1 - Math.min(1, voice * 2.5))));
    const x = mid + (i - 2) * BAR_GAP;
    path += `M${x} ${(mid - half).toFixed(2)}V${(mid + half).toFixed(2)}`;
  }
  return path;
};
