import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getPackProgress } from "../../api/packs";
import { getOffers } from "../../api/users";
import { MoodType } from "../../api/moodCheck/types";
import { ASYNC_KEYS_NAME } from "../../constants/asyncStorageKeys";
import { PROGRAM_FRIENDS, type FriendId, type TaskKind } from "../../friends/friends";
import { TASKS_EACH, afterTalk, wakeDue, type Beat, type GameState, type ProgramFact } from "../../friends/game";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import { track } from "../../util/analytics/postHog";
import { getLocalTodayDateString } from "../../util/functions/date";
import { useMoodCheckStore } from "../mood";

const EMPTY: GameState = {
  talks: [], met: {}, done: [], lastAt: null, ranking: [], programs: {}, woken: [], noWaiting: false, pretendDone: [],
};

interface FriendsState extends GameState {
  /**
   * The game is a hidden test (founder, 27 Dec 2026): off for everyone until it
   * is switched on by tapping the version seven times in Settings.
   */
  on: boolean;
  /** In a crisis nothing is sold anywhere. */
  crisis: boolean;
  /** In a crisis and in the days after it, no friend asks "Keep going with me?". Home itself stays as it is. */
  quiet: boolean;
  /** The server answered once, so we know who comes first and what is owned. */
  synced: boolean;
  setOn: (on: boolean) => void;
  taskDone: (kind: TaskKind | null) => void;
  finishTalk: (beat: Beat) => void;
  finishProgram: (packId: string) => void;
  wokenSeen: (id: FriendId) => void;
  /** Hidden test only. */
  test: (change: Partial<Pick<GameState, "noWaiting" | "pretendDone" | "done">>) => void;
  startOver: () => void;
  sync: () => Promise<void>;
  reset: () => void;
}

let syncing: Promise<void> | null = null;
/** Counts resets, so an answer for the last account is never saved for the next one. */
let owner = 0;

export const useFriendsStore = create<FriendsState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      on: false,
      crisis: false,
      quiet: false,
      synced: false,
      setOn: (on) => {
        set({ on });
        if (on) void get().sync();
      },
      taskDone: (kind) => {
        const { on, done } = get();
        if (!on || done.length >= TASKS_EACH) return;
        set({ done: [...done, kind] });
        track(ANALYTICS_EVENTS.FRIEND_TASK_DONE, { kind, count: done.length + 1 });
      },
      finishTalk: (beat) => {
        if (get().talks.includes(beat.key)) return;
        set(afterTalk(get(), beat, Date.now()));
        track(ANALYTICS_EVENTS.FRIEND_TALK_DONE, { talk: beat.key, bought: beat.bought });
      },
      finishProgram: (packId) => {
        const { on, programs } = get();
        const key = Object.keys(programs).find((k) => programs[k].packId === packId);
        if (on && key) set({ programs: { ...programs, [key]: { ...programs[key], owned: true, status: "COMPLETED" } } });
      },
      wokenSeen: (id) => {
        if (get().woken.includes(id)) return;
        set({ woken: [...get().woken, id] });
        track(ANALYTICS_EVENTS.CHARM_WOKEN, { friend: id });
      },
      test: (change) => set(change),
      startOver: () => {
        const { ranking, programs, noWaiting } = get();
        set({ ...EMPTY, ranking, programs, noWaiting });
      },
      sync: () => {
        if (!get().on) return Promise.resolve();
        const mine = owner;
        syncing ??= readPrograms()
          .then((facts) => {
            if (mine === owner) set({ ...facts, synced: true });
          })
          // No internet: what we knew still stands.
          .catch(() => undefined)
          .finally(() => {
            syncing = null;
          });
        return syncing;
      },
      reset: () => {
        owner += 1;
        syncing = null;
        set({ ...EMPTY, on: false, crisis: false, quiet: false, synced: false });
      },
    }),
    {
      name: ASYNC_KEYS_NAME.SW_ZSTORE_FRIENDS,
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

async function readPrograms(): Promise<Pick<FriendsState, "ranking" | "programs" | "crisis" | "quiet">> {
  const offers = await getOffers();
  const known = useFriendsStore.getState().programs;
  const facts = await Promise.all(
    offers.items.map(async (item): Promise<[string, ProgramFact]> => {
      const fact: ProgramFact = { packId: item.packId, owned: item.owned, status: "NOT_STARTED", day: null, opensAt: null };
      if (!item.owned || !item.packId) return [item.key, fact];
      const p = await getPackProgress(item.packId).catch(() => null);
      if (!p) return [item.key, known[item.key]?.owned ? known[item.key] : fact];
      const day = p.nextIncompleteDay ?? null;
      const closed = day !== null && p.currentDay != null && day > p.currentDay;
      return [
        item.key,
        { ...fact, status: p.packStatus, day, opensAt: closed && p.nextDayOpensAt ? new Date(p.nextDayOpensAt).toISOString() : null },
      ];
    }),
  );
  return {
    ranking: offers.items.filter((i) => !i.owned && i.packId).map((i) => i.key),
    programs: Object.fromEntries(facts),
    crisis: !!offers.crisisSupport,
    quiet: !!offers.crisisSupport || !!offers.supportCard,
  };
}

/** Today's mood check was a hard one. */
export const useHardDay = (): boolean =>
  useMoodCheckStore(
    (s) => (s.moodType === MoodType.ANGRY || s.moodType === MoodType.SAD) && s.lastRecordedDate === getLocalTodayDateString(),
  );

/** The friend whose charm wakes up as this program ends. */
export const wakingFriend = (packId: string): FriendId | null => {
  const s = useFriendsStore.getState();
  const due = s.on ? wakeDue(s) : null;
  const key = due && PROGRAM_FRIENDS.find((f) => f.id === due)?.program?.catalogKey;
  return key && s.programs[key]?.packId === packId ? due : null;
};
