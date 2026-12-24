import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";

/**
 * The two start questions that come later: which were already asked. Each is
 * asked once, at the moment its answer is used. Leaving it counts as asked.
 */
interface StartAskedState {
  moment: boolean;
  voice: boolean;
  markAsked: (question: "moment" | "voice") => void;
  reset: () => void;
}

export const useStartAskedStore = create<StartAskedState>()(
  persist(
    (set) => ({
      moment: false,
      voice: false,
      markAsked: (question) => set({ [question]: true }),
      reset: () => set({ moment: false, voice: false }),
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_START_ASKED,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
