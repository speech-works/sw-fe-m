import { getPremiumVideoUrl } from "../../../../api/library";

/** An address works for an hour. Ten minutes less, so it cannot run out while a video loads. */
const GOOD_FOR = 50 * 60 * 1000;
const known = new Map<string, { at: number; url: Promise<string> }>();

/** Forget every address: they belong to the person who was signed in. */
export const forgetAddresses = () => known.clear();

/** The address of a video. Asked for when a finger touches the tile, so it is there when the video opens. */
export function videoAddress(tutorialId: string, fresh = false) {
  const had = known.get(tutorialId);
  if (had && !fresh && Date.now() - had.at < GOOD_FOR) return had.url;
  const url = getPremiumVideoUrl(tutorialId).then((r) => r.videoUrl);
  known.set(tutorialId, { at: Date.now(), url });
  url.catch(() => {
    if (known.get(tutorialId)?.url === url) known.delete(tutorialId);
  });
  return url;
}
