import { useIsFocused } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { getLibraryReels, LibraryReel } from "../../../../api/library/reels";
import { PARTS } from "./cuts";

/** The open videos, then the next one. Asked again on every visit: a new one may have opened. */
export function useReels() {
  const isFocused = useIsFocused();
  const [reels, setReels] = useState<LibraryReel[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    getLibraryReels()
      .then((all) => setReels(all.filter((r) => PARTS[r.techniqueId])))
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    if (isFocused) load();
  }, [isFocused, load]);

  return { reels, failed, load };
}

/** The video to show on Home: the first open one you have not watched, else the newest. */
export function homeReel(reels: LibraryReel[], watched: string[]) {
  const open = reels.filter((r) => !r.opensOn);
  const fresh = open.find((r) => !watched.includes(r.techniqueId));
  const reel = fresh ?? open[open.length - 1];
  return reel ? { reel, isNew: !!fresh } : null;
}

/** The row on Explore: the newest first, and the one that opens next at the end. */
export function rowReels(reels: LibraryReel[], most = 6) {
  const open = reels.filter((r) => !r.opensOn).reverse();
  return [...open.slice(0, most), ...reels.filter((r) => r.opensOn)];
}
