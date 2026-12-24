import { submitOnboardingAnswers } from "../../api/onboarding";
import { useStartAskedStore } from "../../stores/startAsked";

/**
 * Sends the two later start answers (practice moment, voice). They wait on the
 * phone until the server has them, so a lost connection does not lose an
 * answer we will never ask for again. Safe to call at any time.
 */
export async function sendLateAnswers() {
  const { unsent } = useStartAskedStore.getState();
  if (Object.keys(unsent).length === 0) return;
  try {
    await submitOnboardingAnswers({ answers: unsent });
    // Another answer, or a sign-out, since then: that is not ours to clear.
    if (useStartAskedStore.getState().unsent === unsent) useStartAskedStore.setState({ unsent: {} });
  } catch {
    // Still on the phone. The next open tries again.
  }
}
