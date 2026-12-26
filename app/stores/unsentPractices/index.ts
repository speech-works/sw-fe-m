import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";

/**
 * Practices finished without internet, by activity id, each with the request
 * the server has not had yet (`sendUnsentPractices`). Cleared on sign-out.
 */
interface UnsentPracticesState {
  unsent: Record<string, Record<string, unknown>>;
  keep: (activityId: string, body: Record<string, unknown>) => void;
  drop: (activityId: string) => void;
  reset: () => void;
}

export const useUnsentPracticesStore = create<UnsentPracticesState>()(
  persist(
    (set) => ({
      unsent: {},
      keep: (activityId, body) => set((s) => ({ unsent: { ...s.unsent, [activityId]: body } })),
      drop: (activityId) =>
        set((s) => {
          const { [activityId]: _sent, ...unsent } = s.unsent;
          return { unsent };
        }),
      reset: () => set({ unsent: {} }),
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_UNSENT_PRACTICES,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
