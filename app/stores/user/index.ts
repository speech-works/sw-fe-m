import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { User } from "../../api/users";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";
import { SECURE_KEYS_NAME } from "../../constants/secureStorageKeys";
import { reviveDatesInObject } from "../../util/functions/date";
import { identifyUser } from "../../util/analytics/postHog";
import { loginPurchasesUser } from "../../services/purchases";
import {
  resetDeviceCountrySync,
  syncDeviceCountry,
} from "../../util/functions/deviceCountry";

interface UserState {
  /** The current user object, or null if not loaded/logged in */
  user: User | null;
  setUser: (user: User) => void;
  updateProfilePicture: (uri: string) => void;
  fetchUser: () => Promise<void>;
  clearUser: () => void;
}

/** Several screens ask at once when an activity ends. One request is enough. */
let fetchUserInFlight = false;

/**
 * Identify the user in PostHog with key segmentation traits.
 * All values come directly from the /users/me API response.
 * ⚠️  PII (email, name, phone, dob) and sensitive internal fields
 *     (password, stripeCustomerId, oauthId) are intentionally excluded.
 */
function identifyUserInAnalytics(user: User): void {
  identifyUser(String(user.id), {
    isVerified:          user.isVerified ?? null,
    // Onboarding
    hasOnboarded:        user.hasCompletedOnboarding ?? null,
    // Progression
    level:               user.level ?? null,
    totalXp:             user.totalXp ?? null,
    // Account age (enables cohort analysis by sign-up date)
    createdAt:           user.createdAt?.toISOString() ?? null,
    // Practice Buddy attribution (compare buddy-invited users vs organic)
    acquisitionSource:   user.acquisitionSource ?? null,
    invitedBy:           user.invitedByUserId ?? null,
  });
}

/**
 * `persist` saves the user data is saved to AsyncStorage.
 */
export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      user: null,

      setUser: (user) => {
        set({ user });
      },

      updateProfilePicture: (uri) =>
        set((state) => {
          if (!state.user) return state;
          return { user: { ...state.user, profilePicture: uri } };
        }),

      fetchUser: async () => {
        if (fetchUserInFlight) {
          console.log("[UserStore] fetchUser already in-flight, skipping");
          return;
        }
        fetchUserInFlight = true;

        try {
          const [accessToken, refreshToken] = await Promise.all([
            SecureStore.getItemAsync(SECURE_KEYS_NAME.SW_APP_JWT_KEY),
            SecureStore.getItemAsync(SECURE_KEYS_NAME.SW_APP_REFRESH_TOKEN_KEY),
          ]);

          if (!accessToken && !refreshToken) {
            console.log("[UserStore] No stored session yet, skipping fetchUser");
            return;
          }

          const { getMyUser } = await import("../../api/users");
          const user = await getMyUser();
          set({ user });

          identifyUserInAnalytics(user);
          // Best-effort — links this device's RevenueCat session to our own
          // userId so purchase webhooks carry the right app_user_id. Never
          // blocks user hydration on a purchases-SDK hiccup.
          void loginPurchasesUser(user.id);
          // Once per session: the device region becomes User.countryCode,
          // which picks the crisis helpline. Best-effort, never blocks.
          void syncDeviceCountry(user).then((countryCode) => {
            if (!countryCode) return;
            set((state) =>
              state.user?.id === user.id
                ? { user: { ...state.user, countryCode } }
                : state,
            );
          });
        } catch (error) {
          console.error("UserStore fetchUser error:", error);
        } finally {
          // Always release the lock so the next call can proceed.
          fetchUserInFlight = false;
        }
      },

      clearUser: () => {
        resetDeviceCountrySync();
        set({ user: null });
      },
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_USER, // a unique name for the storage
      storage: createJSONStorage(() => AsyncStorage),
      // Privacy: keep the most sensitive PII out of at-rest storage. These
      // fields are re-hydrated from /users/me via fetchUser() on launch.
      // name/email/avatar are kept for immediate (offline) UI and live in the
      // app's private sandbox. (`undefined` values are dropped by JSON.stringify.)
      partialize: (state) => ({
        user: state.user
          ? ({
              ...state.user,
              phoneNumber: undefined,
              dob: undefined,
              bio: undefined,
              links: undefined,
            } as User)
          : null,
      }),
      onRehydrateStorage: () => (state) => {
        if (state && state.user) {
          state.user = reviveDatesInObject(state.user) as User | null;
        }
      },
    },
  ),
);
