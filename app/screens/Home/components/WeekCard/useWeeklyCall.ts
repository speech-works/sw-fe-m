import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { getWeeklyCall, type WeeklyCall } from "../../../../api/weeklyCall";

/**
 * undefined while the first answer is on its way, null when there is none (no
 * network, or a server without the Weekly Call). A failed refresh keeps the
 * last answer. Asked again on every focus: practice happens on other screens.
 */
export function useWeeklyCall(refreshKey?: number): WeeklyCall | null | undefined {
  const [call, setCall] = useState<WeeklyCall | null | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getWeeklyCall()
        .then((next) => !cancelled && setCall(next))
        .catch(() => !cancelled && setCall((prev) => prev ?? null));
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refreshKey]),
  );

  return call;
}
