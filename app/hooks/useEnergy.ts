import { useEffect, useMemo, useState } from "react";
import { useUserStore } from "../stores/user";
import { energyNow, type Energy } from "../util/functions/energy";

/** The person's energy, moving on by itself once a minute while it is on screen. */
export function useEnergy(onScreen: boolean): Energy | null {
  const user = useUserStore((s) => s.user);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!onScreen) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, [onScreen, user]);
  return useMemo(() => energyNow(user, now), [user, now]);
}
