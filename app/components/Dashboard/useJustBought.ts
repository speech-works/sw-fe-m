import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import type { Offers } from "../../api/users";
import { getPackBrochure, getPackProgress } from "../../api/packs";
import { PackStatus } from "../../api/packs/types";
import { isOpenable } from "../../util/packs/offers";
import { dayOneOf, type BoughtProgram } from "../../util/packs/forYouShelf";
import { forgetJustOwned } from "../../services/purchaseSettlement";

/**
 * P5: the programs whose open payment went through in this session, ready
 * for the Home card "<program> is yours. Day 1: <title>." [Start day 1].
 *
 * Only programs the server lists as owned. Day 1 comes from the brochure, so
 * the card names the real first day. The card stays until day 1 is started:
 * each focus asks the program's progress, and a program that is no longer
 * NOT_STARTED is forgotten. A failed read keeps the card, without the day line
 * when the brochure is missing, unless the active program already says this
 * program has started (`startedPackId`): then its own card stays.
 */
export function useJustBought(
  offers: Offers | null,
  justOwned: readonly string[],
  startedPackId: string | null = null,
): BoughtProgram[] {
  const [loaded, setLoaded] = useState<Record<string, BoughtProgram>>({});
  const [focusNonce, setFocusNonce] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusNonce((n) => n + 1);
    }, []),
  );

  const items = (offers?.items ?? []).filter(
    (i) => justOwned.includes(i.key) && i.owned && isOpenable(i) && !!i.packId,
  );
  const wanted = items.map((i) => i.key).join("|");

  useEffect(() => {
    let alive = true;
    void (async () => {
      const next: Record<string, BoughtProgram> = {};
      for (const item of items) {
        const packId = item.packId as string;
        const [brochure, progress] = await Promise.all([
          getPackBrochure(packId).catch(() => null),
          getPackProgress(packId).catch(() => null),
        ]);
        if (!alive) return;
        const started = progress
          ? progress.packStatus !== PackStatus.NOT_STARTED
          : startedPackId === packId;
        if (started) {
          // Day 1 is under way: the ordinary in-progress card takes over.
          forgetJustOwned(item.key);
          continue;
        }
        next[item.key] = { item, dayOne: dayOneOf(brochure?.modules) };
      }
      if (alive) setLoaded(next);
    })();
    return () => {
      alive = false;
    };
    // `wanted` names the items; the list itself is rebuilt every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, focusNonce, startedPackId]);

  return items.flatMap((i) => (loaded[i.key] ? [loaded[i.key]] : []));
}
