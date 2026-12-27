import { COVERS } from "../covers";
import { PARTS, SHORT_NAME, YOUR_WORD } from "../cuts";
import { opensLine } from "../opensLine";
import { reviveDatesInObject } from "../../../../../util/functions/date";
import { videoFrame } from "../frame";
import { ROOMS } from "../rooms";
import { justPractice, lastWords, stepsOf } from "../steps";
import { homeReel, rowReels } from "../useReels";
import { createVoiceMeter } from "../voiceMeter";

/** One reading every 50 ms. */
const listen = (letters: number, db: number[]) => {
  const meter = createVoiceMeter(letters);
  return db.map((d) => meter(d));
};
const quiet = (n: number) => Array<number>(n).fill(-58);
const voice = (n: number) => Array<number>(n).fill(-20);

describe("the voice light", () => {
  it("fills while you speak and never goes back in a pause or a block", () => {
    const heard = listen(3, [
      ...quiet(8),
      ...voice(2),
      ...quiet(60),
      ...voice(3),
    ]);
    const light = heard.map((h) => h.lit);
    expect(light[7]).toBe(0);
    expect(light[9]).toBeGreaterThan(0);
    expect(light[69]).toBe(light[9]);
    expect(light[light.length - 1]).toBe(1);
  });

  it("stays dark in a quiet room", () => {
    expect(
      listen(3, quiet(100)).every((h) => h.lit === 0 && h.level === 0),
    ).toBe(true);
  });

  it("does not take a noisy room for a voice, but still hears a voice in it", () => {
    // A fan close by, as measured: it moves a few dB around -30.
    const fan = Array.from(
      { length: 100 },
      (_, i) => -30 + 3 * Math.sin(i * 1.7),
    );
    expect(listen(3, [...quiet(4), ...fan]).every((h) => h.lit === 0)).toBe(
      true,
    );
    const spoken = listen(3, [
      ...quiet(4),
      ...fan,
      ...Array<number>(6).fill(-16),
    ]);
    expect(spoken[spoken.length - 1].lit).toBe(1);
  });

  it("catches up when you spoke before the first quiet moment", () => {
    const light = listen(3, [...quiet(4), ...voice(20), ...quiet(6)]).map(
      (h) => h.lit,
    );
    expect(light[light.length - 1]).toBe(1);
  });

  it("does not take the end of the teacher's voice for yours", () => {
    // Measured in the app with nobody speaking: the last word fades, then the room.
    const nobody = [
      -13, -15, -18, -23, -25, -28, -31, -34, -36, -38, -41, -43, -45, -39, -39,
      -41, -43, -42, -41, -43, -39, -38, -39, -41, -36, -38, -33, -34, -32, -33,
      -35, -34, -35, -37, -38, -40, -37, -36, -36, -34, -36, -38, -40, -42, -40,
      -42, -44, -35, -37, -39, -40, -42, -39, -37, -39, -39, -41, -43, -45, -46,
      -48, -46, -44, -47,
    ];
    expect(listen(22, nobody).pop()!.lit).toBeLessThan(0.15);
    expect(listen(22, [...nobody, ...voice(18)]).pop()!.lit).toBe(1);
  });

  it("hears you when you start while the teacher's voice still fades", () => {
    expect(
      listen(3, [-13, -15, -18, -21, -24, -27, ...voice(6)]).pop()!.lit,
    ).toBe(0);
    expect(
      listen(3, [-13, -15, -18, -21, -24, -27, ...voice(6), ...quiet(6)]).pop()!
        .lit,
    ).toBe(1);
  });

  it("asks for more voice for a sentence than for one sound", () => {
    const after = (letters: number) =>
      listen(letters, [...quiet(8), ...voice(4)]).pop()!.lit;
    expect(after(1)).toBe(1);
    expect(after(20)).toBeLessThan(0.5);
  });
});

describe("the cuts", () => {
  const videos = Object.entries(PARTS);

  it("covers all 18 videos, each with a name and a room", () => {
    expect(videos).toHaveLength(18);
    for (const [id] of videos) {
      expect(SHORT_NAME[id]).toBeTruthy();
      expect(ROOMS[id]?.foot).toBeTruthy();
      expect(ROOMS[id]?.dusk).toBeTruthy();
      expect(COVERS[id]?.cover).toBeTruthy();
      expect(COVERS[id]?.avatar).toBeTruthy();
    }
  });

  it.each(videos)(
    "%s plays whole: nothing is left out between two parts",
    (id, parts) => {
      const cuts = parts.flatMap((p) => p.segs);
      const gaps = cuts
        .slice(1)
        .flatMap((cut, i) => (cut.a === cuts[i].b ? [] : [[cuts[i].b, cut.a]]));
      // Recorded twice, so the first take is skipped.
      expect(gaps).toEqual(id === "IDENTIFICATION" ? [[133.46, 148.3]] : []);
      // Only the logo at the start is skipped.
      expect(cuts[0].a).toBeLessThan(10);
    },
  );

  const allSteps = videos.flatMap(([id, parts]) =>
    parts
      .flatMap((p) => p.segs)
      .flatMap((c) =>
        [c, ...(c.then ?? [])].map((step) => ({ id, b: c.b, step })),
      ),
  );

  it("gives you something to do in every video", () => {
    for (const [, parts] of videos)
      expect(
        parts.flatMap((p) => p.segs).filter((c) => stepsOf(c, {}).length)
          .length,
      ).toBeGreaterThanOrEqual(2);
  });

  it("never asks you to let a thought pass: that is no reason to stop a video", () => {
    expect(
      allSteps.some(({ step }) => /thought pass/i.test(step.do ?? "")),
    ).toBe(false);
  });

  it("only uses a pick that was asked for before, with words for every row", () => {
    for (const [, parts] of videos) {
      const rows: Record<string, number> = {};
      for (const step of parts
        .flatMap((p) => p.segs)
        .flatMap((c) => [c, ...(c.then ?? [])])) {
        if (step.of) {
          expect(rows[step.of]).toBeGreaterThan(1);
          expect((step.says ?? step.cues)!.length).toBe(rows[step.of]);
        }
        if (step.ask?.keep) rows[step.ask.keep] = step.ask.rows.length;
      }
    }
  });

  it("has two to four answers for every question", () => {
    for (const { step } of allSteps)
      if (step.ask) {
        expect(step.ask.rows.length).toBeGreaterThanOrEqual(2);
        expect(step.ask.rows.length).toBeLessThanOrEqual(4);
      }
  });

  it("offers a way out when you only try something", () => {
    for (const { step } of allSteps)
      if (step.find) expect(step.find).toContain("Not sure");
  });

  it("writes no em dash on the screen", () => {
    expect(JSON.stringify(PARTS)).not.toMatch(/\u2014/);
  });

  it.each(videos)("%s can be played to the end", (_, parts) => {
    const cuts = parts.flatMap((p) => p.segs);
    for (const cut of cuts) {
      expect(cut.b).toBeGreaterThan(cut.a);
      if (cut.from !== undefined) {
        expect(cut.from).toBeGreaterThan(cut.a);
        expect(cut.from).toBeLessThan(cut.b - 2);
      }
      for (const step of [cut, ...(cut.then ?? [])])
        expect(
          [step.say, step.do, step.ask].filter(Boolean).length,
        ).toBeLessThanOrEqual(1);
    }
    expect(new Set(parts.map((p) => p.title)).size).toBe(parts.length);
  });
});

describe("just practice", () => {
  it.each(Object.entries(PARTS))("%s has a short version", (_, whole) => {
    const parts = justPractice(whole);
    expect(parts[0].title).toBe("Just practice");
    const cuts = parts.flatMap((p) => p.segs);
    // Every piece ends with something to do, and starts close to it.
    for (const cut of cuts) {
      expect(
        cut.then?.length || cut.say || cut.do || cut.ask || cut.says,
      ).toBeTruthy();
      expect(cut.b - cut.a).toBeLessThan(18);
    }
    cuts
      .slice(1)
      .forEach((cut, i) => expect(cut.a).toBeGreaterThanOrEqual(cuts[i].b));
    // What a later step uses is asked here too.
    const steps = cuts.flatMap((c) => [c, ...(c.then ?? [])]);
    const kept = steps.map((step) => step.ask?.keep);
    for (const step of steps) if (step.of) expect(kept).toContain(step.of);
  });
});

describe("the picture", () => {
  const phones: [string, number, number][] = [
    ["small", 375, 667],
    ["usual", 402, 874],
    ["large", 440, 956],
    ["narrow Android", 360, 800],
    ["very tall Android", 360, 920],
  ];
  it.each(phones)("is real video to the bottom of a %s phone", (_, w, h) => {
    for (const tall of [true, false]) {
      const f = videoFrame(tall, w, h);
      expect(f.x).toBeLessThanOrEqual(0.5);
      expect(f.x + f.width).toBeGreaterThanOrEqual(w - 0.5);
      expect(f.y + f.height).toBeGreaterThanOrEqual(
        h === 920 ? h * 0.85 : h - 0.5,
      );
      // The captions are burned in and fill the middle of the picture.
      if (tall) {
        // Name card from 0.077 of the width, captions up to 0.889.
        expect(f.x + 0.077 * f.width).toBeGreaterThan(5);
        expect(f.x + 0.889 * f.width).toBeLessThan(w - 7);
        // Never visibly stretched.
        expect(f.height / f.width / (16 / 9)).toBeLessThanOrEqual(1.0601);
      }
      // The wall picture above a 4:5 video reaches the top.
      else expect(f.y).toBeLessThanOrEqual((620 * f.width) / 1024);
    }
  });
});

describe("the day the next one opens", () => {
  const now = new Date(2026, 11, 30, 22, 0);
  it("says tomorrow, or the day", () => {
    expect(opensLine("2026-12-31", now)).toBe("Opens tomorrow");
    expect(opensLine("2027-01-06", now)).toMatch(/^Opens .*6/);
    // The day arrives through the client that turns dates into Date objects.
    const { opensOn } = reviveDatesInObject({ opensOn: "2026-12-31" });
    expect(opensLine(opensOn, now)).toBe("Opens tomorrow");
  });
});

describe("the ways in", () => {
  const reel = (techniqueId: string, opensOn: string | null = null) => ({
    techniqueId,
    name: techniqueId,
    tutorialId: `t-${techniqueId}`,
    opensOn,
  });
  const reels = [reel("A"), reel("B"), reel("C"), reel("D", "2027-01-07")];

  it("shows the first video you have not watched on Home, with a ring", () => {
    expect(homeReel(reels, ["A"])).toEqual({ reel: reels[1], isNew: true });
  });

  it("shows the newest one without a ring when all are watched", () => {
    expect(homeReel(reels, ["A", "B", "C"])).toEqual({
      reel: reels[2],
      isNew: false,
    });
  });

  it("never shows a video on Home that has not opened", () => {
    expect(homeReel([reel("D", "2027-01-07")], [])).toBeNull();
  });

  it("puts the newest first on Explore and the next one last", () => {
    expect(rowReels(reels).map((r) => r.techniqueId)).toEqual([
      "C",
      "B",
      "A",
      "D",
    ]);
    expect(rowReels(reels, 2).map((r) => r.techniqueId)).toEqual([
      "C",
      "B",
      "D",
    ]);
  });
});

describe("your words", () => {
  const at = (id: string, b: number) =>
    PARTS[id].flatMap((p) => p.segs).find((c) => c.b === b)!;

  it("come back later, and stay open when you passed the question", () => {
    const cut = at("FEARED_WORD_APPROACH", 50.63);
    expect(stepsOf(cut, { word: 0 })[0].say).toBe("Your name");
    expect(stepsOf(cut, {})[0].say).toBe(YOUR_WORD);
  });

  it("leave out a stop that has nothing to say without your pick", () => {
    const cut = at("VALUES_CLARIFICATION", 91.5);
    expect(stepsOf(cut, {})).toHaveLength(0);
    expect(stepsOf(cut, { why: 0 })[0].say).toBe(
      "I practice to connect with people",
    );
  });

  it("are one thing at the end, never two in one line", () => {
    expect(lastWords("CANCELLATIONS", PARTS.CANCELLATIONS, {}).words).toBe(
      "cat",
    );
    expect(
      lastWords("FEARED_WORD_APPROACH", PARTS.FEARED_WORD_APPROACH, {}).words,
    ).toBe("");
    expect(
      lastWords("HIERARCHY_EXPOSURE", PARTS.HIERARCHY_EXPOSURE, { rung: 2 }),
    ).toEqual({ name: "Your first rung", words: "Read aloud, alone" });
  });

  it("use the same rungs in the question and at the end", () => {
    const { rows } = at("HIERARCHY_EXPOSURE", 47.2).ask!;
    rows.forEach((row, rung) =>
      expect(
        lastWords("HIERARCHY_EXPOSURE", PARTS.HIERARCHY_EXPOSURE, { rung })
          .words,
      ).toBe(row),
    );
  });
});
