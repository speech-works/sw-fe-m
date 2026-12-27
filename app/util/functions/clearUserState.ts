import AsyncStorage from "@react-native-async-storage/async-storage";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";
import { isDoneBlocksKey } from "../packs/blockCompletion";

// Local push-token cache key (mirrors the const in notifications.ts).
const PUSH_TOKEN_KEY = "SW_EXPO_PUSH_TOKEN";

/**
 * Wipes ALL locally-persisted, user-scoped state so nothing carries across
 * accounts on a shared device (used by logout and account deletion).
 *
 * Two steps are required:
 *  1. Remove every persisted AsyncStorage key — this clears data at rest.
 *  2. Reset the in-memory zustand stores that hold session-visible data, which
 *     otherwise retain the previous user's state until the app is restarted
 *     (e.g. logout → log in as a different account in the same session).
 */
export async function clearAllPersistedUserState(): Promise<void> {
  // 1) Remove every persisted key (all zustand stores + flags + push token).
  try {
    await AsyncStorage.multiRemove([
      ...Object.values(ASYNC_KEYS_NAME),
      PUSH_TOKEN_KEY,
    ]);
  } catch (e) {
    console.warn("[clearUserState] multiRemove failed:", e);
  }

  // 1b) The program step ticks, one key per day and run, so they are not in
  //     ASYNC_KEYS_NAME. Left behind, the next account on this phone would
  //     see them and send them to the server as its own (E2, 10 Nov 2026).
  try {
    const keys = await AsyncStorage.getAllKeys();
    const tickKeys = keys.filter(isDoneBlocksKey);
    if (tickKeys.length > 0) await AsyncStorage.multiRemove(tickKeys);
  } catch (e) {
    console.warn("[clearUserState] step tick wipe failed:", e);
  }

  // 2) Reset in-memory state for EVERY store that holds user-scoped,
  //    session-visible data — otherwise the previous user's data lingers in
  //    memory until app restart (log out → log in as a different account in
  //    the same session → transiently see the prior user's mood/activities/
  //    assessment answers). Dynamic imports avoid load-order / circular-import
  //    issues. Each reset runs independently so one failing store never skips
  //    the rest.
  const resets: Array<[string, () => unknown | Promise<unknown>]> = [];
  try {
    const [
      { useUserStore },
      { useToolConsentStore },
      { useAICallConsentStore },
      { usePracticeCategorySummaryStore },
      { useVoicePreferenceStore },
      { useSessionStore },
      { useMoodCheckStore },
      { useActivityStore },
      { useReminderStore },
      { useStartAskedStore },
      { useUnsentPracticesStore },
      { useLibraryWatchedStore },
      { useFriendsStore },
      { useOnboardingDraftStore },
      { useOnboardingNudgeStore },
      { useDiscoveryPromptStore },
    ] = await Promise.all([
      import("../../stores/user"),
      import("../../stores/toolConsent"),
      import("../../stores/aiCallConsent"),
      import("../../stores/practiceCategorySummary"),
      import("../../stores/voicePreference"),
      import("../../stores/session"),
      import("../../stores/mood"),
      import("../../stores/activity"),
      import("../../stores/reminders"),
      import("../../stores/startAsked"),
      import("../../stores/unsentPractices"),
      import("../../stores/libraryWatched"),
      import("../../stores/friends"),
      import("../../stores/onboardingDraft"),
      import("../../stores/onboardingNudge"),
      import("../../stores/discoveryPrompt"),
    ]);
    resets.push(
      ["user", () => useUserStore.getState().clearUser()],
      ["toolConsent", () => useToolConsentStore.getState().reset()],
      ["aiCallConsent", () => useAICallConsentStore.getState().reset()],
      ["practiceCategorySummary", () => usePracticeCategorySummaryStore.getState().clearSummary()],
      ["voicePreference", () => useVoicePreferenceStore.getState().reset()],
      ["session", () => useSessionStore.getState().clearSession()],
      ["mood", () => useMoodCheckStore.getState().clearMood()],
      ["activity", () => useActivityStore.getState().clearActivities()],
      // removeAll also cancels the OS-scheduled notifications so a logged-out
      // user's reminders can't fire for the next account on a shared device.
      ["reminders", () => useReminderStore.getState().removeAll()],
      ["startAsked", () => useStartAskedStore.getState().reset()],
      ["unsentPractices", () => useUnsentPracticesStore.getState().reset()],
      ["libraryWatched", () => useLibraryWatchedStore.getState().reset()],
      ["friends", () => useFriendsStore.getState().reset()],
      // Act-1 answers are health-adjacent and live on-device before signup;
      // they must not survive a logout on a shared phone.
      ["onboardingDraft", () => useOnboardingDraftStore.getState().clear()],
      // One person's "leave me alone about onboarding" must not silence the
      // prompt for the next account on this phone — they have their own
      // questions to answer, and nobody has asked them anything yet.
      [
        "onboardingNudge",
        () => useOnboardingNudgeStore.getState().clearSkip(),
      ],
      // Being findable is a disclosure, so the next account on this phone must
      // be ASKED, not inherit a previous user's answer. Without this reset the
      // record survives in memory across a logout inside one session and the
      // new user silently gets the quiet row instead of the offer.
      [
        "discoveryPrompt",
        () => useDiscoveryPromptStore.setState({ offeredAt: null }),
      ],
    );
  } catch (e) {
    console.warn("[clearUserState] loading stores for reset failed:", e);
  }
  // This session's payment memory (pending latch, "just bought", tier holds)
  // is in memory, not a store, and must not reach the next account either.
  resets.push([
    "paymentSession",
    async () => {
      const { resetSessionPaymentState } = await import("../../services/purchaseSettlement");
      resetSessionPaymentState();
    },
  ]);
  // Library video addresses are in memory too, and each was given to one person.
  resets.push([
    "libraryAddresses",
    async () => {
      const { forgetAddresses } = await import("../../screens/Academy/Library/Reels/address");
      forgetAddresses();
    },
  ]);
  for (const [name, reset] of resets) {
    try {
      await reset();
    } catch (e) {
      console.warn(`[clearUserState] reset for store "${name}" failed:`, e);
    }
  }
}
