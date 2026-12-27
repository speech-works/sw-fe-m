import { FRIENDS, PROGRAM_FRIENDS, friendOfProgram, type Friend, type FriendId, type TaskKind } from "./friends";
import { ROSA_BRINGS, type Turn } from "./talks";

/** What the game knows about a program: only facts from the server. */
export interface ProgramFact {
  packId: string | null;
  owned: boolean;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  /** The first day with unfinished work, and when it opens if it is closed now. */
  day: number | null;
  opensAt: string | null;
}

export interface GameState {
  /** Finished talks, oldest first: "sam:0", "rosa:brings:sam". */
  talks: string[];
  /** When each friend was first met. */
  met: Partial<Record<FriendId, number>>;
  /** Small tasks done since the last planned friend came. */
  done: (TaskKind | null)[];
  lastAt: number | null;
  /** Program keys in the server's order for this person, best first. */
  ranking: string[];
  programs: Record<string, ProgramFact>;
  /** Friends whose charm was seen waking up. */
  woken: FriendId[];
  /** Hidden test only. */
  noWaiting: boolean;
  pretendDone: FriendId[];
}

/** Who comes next, and what is said. */
export interface Beat {
  key: string;
  friend: FriendId;
  turns: Turn[];
  /** The first time you see this person: a shadow until then, and a gift at the end. */
  meeting: boolean;
  /** Their program was bought and started: they come at once, without tasks. */
  bought: boolean;
}

export const TASKS_EACH = 3;
/** At most one visit or new friend a week. */
const WEEK_DAYS = 7;
/** At most one new program friend a month. */
const MONTH_DAYS = 28;

const beat = (friend: FriendId, n: number, bought = false): Beat => ({
  key: `${friend}:${n}`,
  friend,
  turns: FRIENDS[friend].talks[n],
  meeting: n === 0,
  bought,
});

const midnight = (at: number) => {
  const d = new Date(at);
  d.setHours(0, 0, 0, 0);
  return d;
};
/** Whole calendar days, so "Thursday" means all of Thursday. */
const plusDays = (at: number, days: number) => {
  const d = midnight(at);
  d.setDate(d.getDate() + days);
  return d.getTime();
};

export const isFinished = (s: GameState, id: FriendId): boolean => {
  const key = FRIENDS[id].program?.catalogKey;
  return !!key && (s.pretendDone.includes(id) || s.programs[key]?.status === "COMPLETED");
};
/** An everyday friend's charm is awake at once. A program friend's wakes up on the last day. */
export const isAwake = (s: GameState, id: FriendId): boolean =>
  s.met[id] !== undefined && (!FRIENDS[id].program || isFinished(s, id));

const owns = (s: GameState, f: Friend) => !!f.program && !!s.programs[f.program.catalogKey]?.owned;

/** The next person after the friends you know. Nothing here is random. */
export function nextBeat(s: GameState, now: number): Beat | null {
  const seen = (key: string) => s.talks.includes(key);
  // Buying is meeting: day 1 of the program brings its friend.
  const joined = PROGRAM_FRIENDS.find((f) => {
    const fact = s.programs[f.program!.catalogKey];
    return s.met[f.id] === undefined && !!fact?.owned && fact.status !== "NOT_STARTED";
  });
  if (joined) return beat(joined.id, 0, true);

  const ordered = [
    ...s.ranking.map(friendOfProgram).filter((f): f is Friend => !!f),
    ...PROGRAM_FRIENDS,
  ];
  const nextProgram = ordered.find((f) => s.met[f.id] === undefined && !owns(s, f))?.id ?? null;
  // One program at a time: while one runs, only everyday friends are new.
  const running = !s.noWaiting && Object.values(s.programs).some((p) => p.owned && p.status === "IN_PROGRESS");
  if (!s.talks.length) return beat(running || !nextProgram ? "rosa" : nextProgram, 0);

  // Someone new comes back once before the next new face.
  const [lastFriend, lastPart] = s.talks[s.talks.length - 1].split(":") as [FriendId, string];
  if (lastPart === "0" && FRIENDS[lastFriend].program && !seen(`${lastFriend}:1`)) return beat(lastFriend, 1);
  if (s.met.rosa === undefined) return beat("rosa", 0);

  if (nextProgram) {
    const intro = `rosa:brings:${nextProgram}`;
    const lastNew = Math.max(0, ...PROGRAM_FRIENDS.map((f) => s.met[f.id] ?? 0));
    if (!running) {
      if (!seen(intro))
        return { key: intro, friend: "rosa", turns: ROSA_BRINGS[nextProgram as "sam" | "leila"], meeting: false, bought: false };
      if (s.noWaiting || !lastNew || now >= plusDays(lastNew, MONTH_DAYS)) return beat(nextProgram, 0);
    }
  }
  // Old friends drop by, the one you know longest first.
  const visits = (Object.keys(s.met) as FriendId[])
    .sort((a, b) => s.met[a]! - s.met[b]!)
    .flatMap((id) => FRIENDS[id].talks.map((_, n) => ({ id, n })).filter(({ n }) => n > 0 && !seen(`${id}:${n}`)));
  visits.sort((a, b) => a.n - b.n);
  return visits.length ? beat(visits[0].id, visits[0].n) : null;
}

/** The day the next friend can come, or null when only tasks are missing. */
export function opensOn(s: GameState, b: Beat, now: number): number | null {
  if (b.bought || s.noWaiting || !s.talks.length || s.lastAt === null) return null;
  const at = plusDays(s.lastAt, WEEK_DAYS);
  return at > now ? at : null;
}

/** The very first friend comes after one practice. After that it takes three small tasks. */
export const tasksFor = (s: GameState, b: Beat): number => (b.bought ? 0 : s.talks.length ? TASKS_EACH : 1);

export const tasksLeft = (s: GameState, b: Beat): number => Math.max(0, tasksFor(s, b) - s.done.length);

export const isReady = (s: GameState, b: Beat, now: number): boolean => !tasksLeft(s, b) && !opensOn(s, b, now);

export interface TaskRow {
  kind: TaskKind | null;
  done: boolean;
}
const EASY: TaskKind[] = ["READING", "VIDEO", "COGNITIVE"];

/** The list on the card. Any practice counts: one that was not on the list takes the last open place. */
export function taskRows(s: GameState, b: Beat, hardDay: boolean): TaskRow[] {
  const count = tasksFor(s, b);
  const plan: TaskRow[] = (count === 1 ? [null] : hardDay ? EASY : FRIENDS[b.friend].tasks)
    .slice(0, count)
    .map((kind) => ({ kind, done: false }));
  for (const kind of s.done.slice(0, count)) {
    const same = plan.find((r) => !r.done && r.kind === kind);
    const row = same ?? [...plan].reverse().find((r) => !r.done);
    if (row) Object.assign(row, { kind, done: true });
  }
  return [...plan].sort((a, z) => Number(z.done) - Number(a.done));
}

/** After a talk. A friend who came with a program leaves the finished tasks alone. */
export function afterTalk(s: GameState, b: Beat, now: number): Partial<GameState> {
  return {
    talks: s.talks.includes(b.key) ? s.talks : [...s.talks, b.key],
    met: b.meeting ? { ...s.met, [b.friend]: s.met[b.friend] ?? now } : s.met,
    done: b.bought ? s.done : [],
    lastAt: now,
    woken: b.meeting && isFinished(s, b.friend) && !s.woken.includes(b.friend) ? [...s.woken, b.friend] : s.woken,
  };
}

/** A program was finished and its charm has not been seen waking up yet. */
export const wakeDue = (s: GameState): FriendId | null =>
  PROGRAM_FRIENDS.find((f) => s.met[f.id] !== undefined && isFinished(s, f.id) && !s.woken.includes(f.id))?.id ?? null;

const newestMet = (s: GameState, friends: Friend[]): Friend | null =>
  friends.filter((f) => s.met[f.id] !== undefined).sort((a, z) => s.met[z.id]! - s.met[a.id]!)[0] ?? null;

/** "Keep going with Sam" stays on Home until the next person comes. */
export function offerOnHome(s: GameState): Friend | null {
  const f = newestMet(s, Object.values(FRIENDS));
  return f?.program && !owns(s, f) ? f : null;
}

export interface NextStep {
  friend: Friend;
  title: string;
  sub: string;
}
/** Out of energy: a program day never needs any. */
export function withoutEnergy(s: GameState, now: number): NextStep | null {
  const running = PROGRAM_FRIENDS.find((f) => {
    const p = s.programs[f.program!.catalogKey];
    return p?.owned && p.status !== "COMPLETED" && p.day !== null && (!p.opensAt || Date.parse(p.opensAt) <= now);
  });
  if (running)
    return { friend: running, title: `Day ${s.programs[running.program!.catalogKey].day} with ${running.name}`, sub: "Needs no energy" };
  const f = newestMet(s, PROGRAM_FRIENDS.filter((x) => !owns(s, x)));
  return f ? { friend: f, title: `Keep going with ${f.name}`, sub: `${f.his === "his" ? "His" : "Her"} program needs no energy` } : null;
}

/** With fewer program days left than this, counting them talks people out of starting. */
const FEW_DAYS = 3;

/** An interview was just saved: the friend whose program is about it. */
export function forInterview(s: GameState, daysLeft: number): NextStep {
  const sam = FRIENDS.sam;
  const { catalogKey, days } = sam.program!;
  const fact = s.programs[catalogKey];
  if (fact?.owned && fact.status !== "COMPLETED")
    return { friend: sam, title: fact.day ? `Day ${fact.day} with Sam` : "Go on with Sam", sub: "For your interview" };
  if (fact?.owned) return { friend: sam, title: "Go back to Sam", sub: "For your interview" };
  if (daysLeft < FEW_DAYS) return { friend: sam, title: "Get ready with Sam", sub: "For this interview and the next" };
  const fit = daysLeft < days ? `${daysLeft} of ${days} days fit before it` : `${days} days, before your interview`;
  return { friend: sam, title: "Get ready with Sam", sub: fit };
}
