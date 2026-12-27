import CATALOG from "../../components/KitAvatar/kit/catalog.json";
import { FRIENDS, type FriendId } from "../friends";
import {
  afterTalk, forInterview, isAwake, isReady, nextBeat, offerOnHome, opensOn, taskRows, tasksLeft, wakeDue, withoutEnergy,
  type GameState, type ProgramFact,
} from "../game";

const DAY = 86_400_000;
const START = new Date(2026, 11, 28, 10).getTime();
const fresh = (more: Partial<GameState> = {}): GameState => ({
  talks: [], met: {}, done: [], lastAt: null, ranking: ["interview_ready", "art_of_disclosure"], programs: {}, woken: [], noWaiting: false, pretendDone: [], ...more,
});
const fact = (more: Partial<ProgramFact> = {}): ProgramFact => ({ packId: "p", owned: true, status: "IN_PROGRESS", day: 1, opensAt: null, ...more });

/** Lives through the game: three tasks a day, a talk as soon as it opens. */
const live = (s: GameState, days: number, onDay?: (d: number, s: GameState) => GameState) => {
  const log: [number, string][] = [];
  for (let d = 0; d < days; d++) {
    if (onDay) s = onDay(d, s);
    const now = START + d * DAY;
    s = { ...s, done: [...s.done, "READING", "FUN", "VIDEO"].slice(0, 3) as GameState["done"] };
    for (let b = nextBeat(s, now); b && isReady(s, b, now); b = nextBeat(s, now)) {
      log.push([d, b.key]);
      s = { ...s, ...afterTalk(s, b, now) };
    }
  }
  return { log, s };
};

describe("who comes, and when", () => {
  it("the first friend fits the goal and comes after one practice", () => {
    const s = fresh({ ranking: ["panic_button", "art_of_disclosure", "interview_ready"] });
    const b = nextBeat(s, START)!;
    expect(b.key).toBe("leila:0");
    expect(isReady(s, b, START)).toBe(false);
    expect(isReady({ ...s, done: ["FUN"] }, b, START)).toBe(true);
  });

  it("someone comes once a week, and a new program friend once a month", () => {
    const { log } = live(fresh(), 80);
    expect(log.slice(0, 5)).toEqual([[0, "sam:0"], [7, "sam:1"], [14, "rosa:0"], [21, "rosa:brings:leila"], [28, "leila:0"]]);
    expect(log.map(([, k]) => k).sort()).toEqual(["leila:0", "leila:1", "leila:2", "rosa:0", "rosa:1", "rosa:brings:leila", "sam:0", "sam:1", "sam:2"]);
    log.slice(1).forEach(([d], i) => expect(d - log[i][0]).toBeGreaterThanOrEqual(7));
  });

  it("a break costs nothing", () => {
    const { s } = live(fresh(), 8);
    const later = START + 200 * DAY;
    expect(nextBeat(s, later)?.key).toBe("rosa:0");
    expect(opensOn(s, nextBeat(s, later)!, later)).toBeNull();
  });

  it("ends quietly when every talk was heard", () => {
    const { s } = live(fresh(), 120);
    expect(nextBeat(s, START + 200 * DAY)).toBeNull();
  });
});

describe("buying is meeting", () => {
  it("the friend comes when the program starts, not when it is only bought", () => {
    const s = fresh({ programs: { interview_ready: fact({ status: "NOT_STARTED" }) } });
    expect(nextBeat(s, START)?.key).toBe("leila:0");
    const started = fresh({ programs: { interview_ready: fact() } });
    expect(nextBeat(started, START)).toMatchObject({ key: "sam:0", bought: true });
    expect(isReady(started, nextBeat(started, START)!, START)).toBe(true);
  });

  it("finished tasks still count afterwards", () => {
    const s = fresh({ done: ["FUN", "VIDEO"], programs: { interview_ready: fact() } });
    expect(afterTalk(s, nextBeat(s, START)!, START).done).toEqual(["FUN", "VIDEO"]);
  });

  it("no new program friend while a program runs, and none is offered that is owned", () => {
    const { log } = live(fresh({ programs: { word_swap: fact() } }), 90);
    expect(log[0][1]).toBe("rosa:0");
    expect(log.map(([, k]) => k).filter((k) => /sam|leila/.test(k))).toEqual([]);
    const owner = live(fresh({ programs: { interview_ready: fact({ status: "COMPLETED" }) } }), 90);
    expect(owner.log.filter(([, k]) => k === "sam:0")).toHaveLength(1);
  });
});

describe("tasks", () => {
  const second = { ...fresh(), ...afterTalk(fresh({ done: ["FUN"] }), nextBeat(fresh(), START)!, START) };
  it("start again for the next friend", () => {
    expect(tasksLeft(second, nextBeat(second, START)!)).toBe(3);
  });
  it("any practice counts, also one that was not on the list", () => {
    const s = { ...second, done: ["COGNITIVE", "VIDEO"] as GameState["done"] };
    const rows = taskRows(s, nextBeat(s, START)!, false);
    expect(rows).toHaveLength(3);
    expect(rows.filter((r) => r.done).map((r) => r.kind).sort()).toEqual(["COGNITIVE", "VIDEO"]);
  });
  it("are easier on a hard day, and never the mood check", () => {
    const kinds = taskRows(second, nextBeat(second, START)!, true).map((r) => r.kind);
    expect(kinds).toEqual(["READING", "VIDEO", "COGNITIVE"]);
  });
});

describe("charms", () => {
  it("an everyday charm is awake at once, a program charm sleeps until the last day", () => {
    const s = fresh({ met: { rosa: 1, sam: 2 } });
    expect([isAwake(s, "rosa"), isAwake(s, "sam"), isAwake(s, "leila")]).toEqual([true, false, false]);
    const done = { ...s, programs: { interview_ready: fact({ status: "COMPLETED" }) } };
    expect(isAwake(done, "sam")).toBe(true);
    expect(wakeDue(done)).toBe("sam");
    expect(wakeDue({ ...done, woken: ["sam"] as FriendId[] })).toBeNull();
  });
  it("are never a free part of the Avatar Studio", () => {
    const free = Object.entries((CATALOG as any).parts).map(([id, p]: any) => `${id} ${p.label ?? ""}`.toLowerCase());
    const mine = ["coin", "watch", "locket"];
    expect(Object.values(FRIENDS).map((f) => mine.some((w) => f.charm.name.includes(w)))).toEqual([true, true, true]);
    for (const word of [...mine, "medallion", "amulet"]) expect(free.filter((x) => x.includes(word))).toEqual([]);
  });
});

describe("where it leads", () => {
  it("the offer stays on Home until the next person comes, and never for an owner", () => {
    expect(offerOnHome(fresh({ met: { sam: 1 } }))?.id).toBe("sam");
    expect(offerOnHome(fresh({ met: { sam: 1, rosa: 2 } }))).toBeNull();
    expect(offerOnHome(fresh({ met: { sam: 1 }, programs: { interview_ready: fact() } }))).toBeNull();
  });
  it("without energy: an open day first, then the friend met last, else nothing", () => {
    expect(withoutEnergy(fresh(), START)).toBeNull();
    expect(withoutEnergy(fresh({ met: { sam: 1, leila: 2 } }), START)?.title).toBe("Keep going with Leila");
    expect(withoutEnergy(fresh({ met: { sam: 1 }, programs: { interview_ready: fact({ day: 7 }) } }), START)?.title).toBe("Day 7 with Sam");
    const closed = fresh({ met: { sam: 1 }, programs: { interview_ready: fact({ opensAt: new Date(START + DAY).toISOString() }) } });
    expect(withoutEnergy(closed, START)).toBeNull();
  });
  it("says how many days fit before the interview", () => {
    expect(forInterview(fresh(), 4).sub).toBe("4 of 14 days fit before it");
    expect(forInterview(fresh(), 3).sub).toBe("3 of 14 days fit before it");
    expect(forInterview(fresh(), 30).sub).toBe("14 days, before your interview");
  });
  it("still offers the program when the interview is very close, without counting the days", () => {
    for (const d of [2, 1, 0]) expect(forInterview(fresh(), d)).toMatchObject({ title: "Get ready with Sam", sub: "For this interview and the next" });
    expect(forInterview(fresh({ programs: { interview_ready: fact({ day: 7 }) } }), 1).title).toBe("Day 7 with Sam");
  });
});

it("the words: short, no long dash, two lines to pick in every turn", () => {
  for (const f of Object.values(FRIENDS))
    for (const t of f.talks.flat()) {
      expect(t.lines).toHaveLength(2);
      expect([t.says, t.own, ...t.lines.flat()].join(" ")).not.toMatch(/—/);
    }
});
