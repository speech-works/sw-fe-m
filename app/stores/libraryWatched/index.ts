import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";

/** The Library videos watched to the end on this phone. It only decides the ring on Home. */
interface LibraryWatchedState {
  watched: string[];
  markWatched: (techniqueId: string) => void;
  reset: () => void;
}

export const useLibraryWatchedStore = create<LibraryWatchedState>()(
  persist(
    (set) => ({
      watched: [],
      markWatched: (techniqueId) =>
        set((s) =>
          s.watched.includes(techniqueId)
            ? s
            : { watched: [...s.watched, techniqueId] },
        ),
      reset: () => set({ watched: [] }),
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_LIBRARY_WATCHED,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
