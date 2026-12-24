import { useEffect, useState } from "react";
import { useOnboardingDraftStore } from "../stores/onboardingDraft";
import { useUserStore } from "../stores/user";
import { replayOnboardingDraft } from "../util/functions/replayOnboardingDraft";

/** The longest anyone waits for it. After that the app opens, and the answers land when they land. */
export const SEND_WAIT_MS = 4000;

/**
 * Sends the start answers kept on the phone, and says when the app must wait for them.
 *
 * Home loads its programs, folder and call once, when it opens. Opened a moment
 * before the answers land, it would show a new person the general list instead
 * of the program their plan just promised.
 */
export function useSendStartAnswers(isLoggedIn: boolean, userId: string | undefined, draftHydrated: boolean) {
  const completedAt = useOnboardingDraftStore((s) => s.completedAt);
  const pending = isLoggedIn && (!draftHydrated || !!completedAt);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const cap = setTimeout(() => setGaveUp(true), SEND_WAIT_MS);
    return () => {
      clearTimeout(cap);
      setGaveUp(false);
    };
  }, [pending]);

  useEffect(() => {
    if (!isLoggedIn || !completedAt) return;
    // Right after sign-in nobody has loaded the user: Home does that, and Home is what waits here.
    if (!userId) return void useUserStore.getState().fetchUser();
    let current = true;
    // Sent: the draft is cleared, and that ends the wait by itself.
    void replayOnboardingDraft(userId).then((r) => {
      if (current && r === "failed") setGaveUp(true);
    });
    return () => {
      current = false;
    };
  }, [isLoggedIn, userId, completedAt]);

  return pending && !gaveUp;
}
