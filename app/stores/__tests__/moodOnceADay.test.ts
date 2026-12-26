import AsyncStorage from "@react-native-async-storage/async-storage";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";
import { getLocalTodayDateString } from "../../util/functions/date";

jest.mock("../../api/moodCheck", () => ({ getTodayMood: jest.fn() }));

const KEY = ASYNC_KEYS_NAME.SW_ZSTORE_MOOD_CHECK;
/** A fresh start of the app: the module is loaded again, the phone's storage stays. */
const start = async () => {
  let store: typeof import("../mood").useMoodCheckStore;
  jest.isolateModules(() => {
    jest.doMock("@react-native-async-storage/async-storage", () => AsyncStorage);
    store = require("../mood").useMoodCheckStore;
  });
  await new Promise((r) => setTimeout(r, 20));
  return store!;
};

describe("the mood question comes once a day", () => {
  beforeEach(() => AsyncStorage.clear());

  it("is ready on the very first start", async () => {
    const store = await start();
    expect(store.getState()._hasHydrated).toBe(true);
    expect(store.getState().lastPopupDate).toBeNull();
  });

  it("remembers through many restarts that it was shown today", async () => {
    (await start()).getState().setPopupShown();
    for (let i = 0; i < 3; i++) {
      const store = await start();
      expect(store.getState()._hasHydrated).toBe(true);
      expect(store.getState().lastPopupDate).toBe(getLocalTodayDateString());
    }
  });

  it("asks again the next day", async () => {
    const old = { hasRecordedToday: true, moodType: "CALM", lastRecordedDate: "2026-01-01", lastPopupDate: "2026-01-01" };
    await AsyncStorage.setItem(KEY, JSON.stringify({ state: old, version: 0 }));
    const state = (await start()).getState();
    expect(state.hasRecordedToday).toBe(false);
    expect(state.moodType).toBeNull();
    expect(state.lastPopupDate).not.toBe(getLocalTodayDateString());
  });
});
