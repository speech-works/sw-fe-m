import { useCallback, useEffect, useRef, useState } from "react";
import { useUserStore } from "../stores/user";
import { loadOpenCheckoutKinds } from "../services/openCheckout";
import {
  justOwnedKeys,
  onCheckoutsChanged,
  onPurchasesMayHaveChanged,
  type CheckoutOpenKind,
} from "../services/purchaseSettlement";

export interface OpenCheckoutsState {
  /** Programs with an open payment, by catalog key (P5). */
  open: Record<string, CheckoutOpenKind>;
  /** Programs whose open payment went through in this session. */
  justOwned: string[];
}

const EMPTY: OpenCheckoutsState = { open: {}, justOwned: [] };

/**
 * P5: which programs have an open payment, for every surface that picks an
 * offer, a buy line or a program card. Reads the one shared answer
 * (loadOpenCheckoutKinds) and reads it again whenever a record or the latch
 * changes, and when purchases may have changed (app to the front, new
 * customer info from the store).
 *
 * Until the first read lands it reports nothing open. That is a few
 * milliseconds of AsyncStorage on mount, and the program page still guards
 * Buy on its own.
 */
export function useOpenCheckouts(): OpenCheckoutsState {
  const userId = useUserStore((s) => s.user?.id ?? null);
  const [state, setState] = useState<OpenCheckoutsState>(EMPTY);
  const alive = useRef(true);
  // Each read is numbered, so a slow read never overwrites a newer one.
  const seq = useRef(0);

  const read = useCallback(async () => {
    const n = ++seq.current;
    try {
      const open = await loadOpenCheckoutKinds(userId);
      if (!alive.current || n !== seq.current) return;
      setState({ open, justOwned: justOwnedKeys() });
    } catch (error) {
      console.warn("[useOpenCheckouts] read failed:", error);
    }
  }, [userId]);

  useEffect(() => {
    alive.current = true;
    void read();
    const offChecks = onCheckoutsChanged(() => void read());
    const offPurchases = onPurchasesMayHaveChanged(() => void read());
    return () => {
      alive.current = false;
      offChecks();
      offPurchases();
    };
  }, [read]);

  return state;
}
