import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";
import { isNotificationPermissionGranted } from "../../util/functions/notifications";

interface NotificationPermissionState {
  /** null until the first read — "unknown", which must never look like "denied". */
  granted: boolean | null;
  /** Whether we have already made the one proactive ask. */
  hasAsked: boolean;

  refresh: () => Promise<void>;
  markAsked: () => void;
}

export const useNotificationPermissionStore =
  create<NotificationPermissionState>()(
    persist(
      (set) => ({
        granted: null,
        hasAsked: false,

        // Called on mount and on every foreground: the user can flip this in
        // system settings at any time, and the app is never told.
        refresh: async () => {
          set({ granted: await isNotificationPermissionGranted() });
        },

        markAsked: () => set({ hasAsked: true }),
      }),
      {
        name: ASYNC_KEYS_NAME.SW_ZSTORE_NOTIFICATION_PERMISSION,
        storage: createJSONStorage(() => AsyncStorage),
        // `granted` is deliberately NOT persisted — it is OS state, not ours,
        // and a stale `false` from last launch would flash a warning at someone
        // who has since enabled notifications.
        partialize: (s) => ({
          hasAsked: s.hasAsked,
        }),
      },
    ),
  );

/**
 * Is the setting relevant at all? True only once we KNOW permission is missing
 * — `null` (not yet read) deliberately shows nothing rather than guessing.
 */
export const selectShowNotificationRow = (
  s: NotificationPermissionState,
): boolean => s.granted === false;
