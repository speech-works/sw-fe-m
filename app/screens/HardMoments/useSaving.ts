import { useCallback, useEffect, useRef, useState } from "react";
import { showErrorBottomSheet } from "../../util/functions/bottomSheet";

/**
 * One save at a time. `run` gives back null when it failed, after saying so, and
 * undefined when another one is on its way or the page is gone.
 */
export function useSaving() {
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const run = useCallback(async <T,>(work: () => Promise<T>): Promise<T | null | undefined> => {
    if (busy.current) return undefined;
    busy.current = true;
    setSaving(true);
    try {
      const result = await work();
      return alive.current ? result : undefined;
    } catch {
      if (!alive.current) return undefined;
      showErrorBottomSheet("That did not work", "Check your internet, then try again.");
      return null;
    } finally {
      busy.current = false;
      if (alive.current) setSaving(false);
    }
  }, []);
  return { saving, run };
}
