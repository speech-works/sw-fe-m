import { getUserOnboardingAnswers, submitOnboardingAnswers } from "../../api/onboarding";
import { getMyUser } from "../../api/users";
import { START_KEYS } from "../../constants/startQuestions";
import { useOnboardingDraftStore } from "../../stores/onboardingDraft";
import { useUserStore } from "../../stores/user";

/** One per account: the next person on this phone must not get the last one's result. */
const running = new Map<string, ReturnType<typeof replay>>();

/**
 * Sends the finished start answers to the account, once, then clears them here.
 *
 * It runs from MainNavigator, not from the sign-in screen: signing in unmounts
 * that screen, and a request started there can die before it lands.
 *
 * Any sign-in gets here, also into an account that is years old or belongs to
 * someone else on this phone. So an account that already has these answers
 * keeps them, and the answers on the phone are dropped.
 *
 * Safe to call again after any failure: the next try finds what already landed.
 */
export function replayOnboardingDraft(userId: string) {
  const already = running.get(userId);
  if (already) return already;
  const sending = replay(userId).finally(() => running.delete(userId));
  running.set(userId, sending);
  return sending;
}

async function replay(userId: string) {
  const { answers, completedAt } = useOnboardingDraftStore.getState();
  if (!completedAt) return "nothing-to-do" as const;
  const stillThem = () => useUserStore.getState().user?.id === userId;
  try {
    const records = await getUserOnboardingAnswers(userId);
    const known = records.some((r) => r.answers?.[START_KEYS.WHERE] !== undefined);
    if (!stillThem()) return "failed" as const;
    if (!known) await submitOnboardingAnswers({ answers });
    // Before the clear. The other way round, the questions would show for a
    // moment to someone who has just answered them.
    const user = await getMyUser();
    if (!stillThem()) return "failed" as const;
    useUserStore.getState().setUser(user);
    // Answers they changed while this was on its way are not ours to delete.
    if (useOnboardingDraftStore.getState().answers === answers) useOnboardingDraftStore.getState().clear();
    return known ? ("nothing-to-do" as const) : ("replayed" as const);
  } catch (err) {
    // The answers stay on the phone, and the next open tries again.
    console.warn("[onboarding] could not send the start answers:", err);
    return "failed" as const;
  }
}
