import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";

/**
 * The two start questions that come later: which were already asked. Each is
 * asked once, at the moment its answer is used. Leaving it counts as asked.
 *
 * `unsent` holds an answer until the server has it (`sendLateAnswers`).
 */
interface StartAskedState {
  moment: boolean;
  voice: boolean;
  unsent: Record<string, string>;
  markAsked: (question: "moment" | "voice") => void;
  keepUnsent: (key: string, answer: string) => void;
  reset: () => void;
}

export const useStartAskedStore = create<StartAskedState>()(
  persist(
    (set) => ({
      moment: false,
      voice: false,
      unsent: {},
      markAsked: (question) => set({ [question]: true }),
      keepUnsent: (key, answer) => set((s) => ({ unsent: { ...s.unsent, [key]: answer } })),
      reset: () => set({ moment: false, voice: false, unsent: {} }),
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_START_ASKED,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
