import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * How a turn ends on an AI call: with a tap ("take your time"), or with a pause
 * (free flow). The call screen keeps the last choice (founder pick R3 A,
 * 2026-12-23). A preference for this phone, like SW_HAPTICS, so it stays after
 * a log out.
 */
interface CallModeState {
  takeYourTime: boolean;
  setTakeYourTime: (on: boolean) => void;
}

export const useCallModeStore = create<CallModeState>()(
  persist(
    (set) => ({
      takeYourTime: true,
      setTakeYourTime: (takeYourTime) => set({ takeYourTime }),
    }),
    { name: "SW_CALL_MODE", storage: createJSONStorage(() => AsyncStorage) },
  ),
);
