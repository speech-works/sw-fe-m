import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { getWallet } from "../api";
import type { Wallet } from "../api/users";
import { callBadge } from "../util/functions/callAllowance";

/** How many calls are waiting, for the card that spends them. Null until known. */
export function useCallBadge(): string | null {
  const [wallet, setWallet] = useState<Wallet | null>(null);

  // On focus, not on mount: React Navigation keeps this screen alive behind
  // the call flow, so a wallet fetched once would still say a call is
  // waiting after the user came back from spending it.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getWallet()
        .then((w) => {
          if (!cancelled) setWallet(w);
        })
        .catch((error) =>
          console.error("[useCallBadge] Failed to fetch wallet:", error),
        );
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return callBadge(wallet);
}
