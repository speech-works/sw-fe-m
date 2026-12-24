import type { AuthStackParamList } from "./AuthNavigator";

/**
 * Which screen the logged-out half of the app opens on. Its own module, so it
 * can be tested without mounting a navigator.
 */
export function pickAuthEntryRoute(state: {
  /** The PRE_AUTH_ONBOARDING_ENABLED runtime flag. */
  preAuthEnabled: boolean;
  /** They pressed "Save and start" but never made an account. */
  draftCompleted: string | null;
}): keyof AuthStackParamList {
  if (!state.preAuthEnabled) return "Auth";
  // Back to their own start, not to a login wall.
  if (state.draftCompleted) return "Start";
  return "ActOneWelcome";
}
