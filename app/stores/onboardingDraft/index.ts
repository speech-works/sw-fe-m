import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";
import type { StartAnswers } from "../../constants/startQuestions";

interface OnboardingDraftState {
  answers: StartAnswers;
  /** They pressed "Save and start". Until the server has the answers, nothing asks again. */
  completedAt: string | null;
  setAnswer: (key: string, value: string | string[]) => void;
  markCompleted: () => void;
  clear: () => void;
}

const EMPTY = { answers: {} as StartAnswers, completedAt: null };

/**
 * The start answers, held ON THE DEVICE until there is an account.
 *
 * They are health-adjacent answers about a person, and before sign-up there is
 * no account to attach them to. So nothing is sent: only step numbers leave the
 * device. `replayOnboardingDraft` sends them once, then this store is cleared.
 */
export const useOnboardingDraftStore = create<OnboardingDraftState>()(
  persist(
    (set) => ({
      ...EMPTY,
      // A changed answer is not saved until they press the button again.
      setAnswer: (key, value) =>
        set((s) => ({ answers: { ...s.answers, [key]: value }, completedAt: null })),
      markCompleted: () => set({ completedAt: new Date().toISOString() }),
      clear: () => set(EMPTY),
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_ONBOARDING_DRAFT,
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      // Version 1 held answers to questions that no longer exist.
      migrate: () => EMPTY as OnboardingDraftState,
    },
  ),
);
