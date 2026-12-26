import { calmRate } from "../calmRate";
import { COVERS } from "../covers";
import { CALM, PARTS, SHORT_NAME } from "../cuts";
import { opensLine } from "../opensLine";
import { videoFrame } from "../frame";
import { ROOMS } from "../rooms";
import { lastWords } from "../lastWords";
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

  // In these the teacher only explains or shows, so the video never stops.
  const NO_TURN = [
    "ACT_DEFUSION",
    "COGNITIVE_RESTRUCTURING",
    "CONTINUOUS_PHONATION",
    "HIERARCHY_EXPOSURE",
    "IDENTIFICATION",
    "PROLONGED_SPEECH",
  ];

  it("stops only in the videos where the teacher hands over to you", () => {
    const none = videos.filter(
      ([, parts]) =>
        !parts.some((p) => p.segs.some((c) => c.say || c.do || c.ask)),
    );
    expect(none.map(([id]) => id).sort()).toEqual(NO_TURN);
  });

  it("never stops for something silent alone", () => {
    const cuts = videos.flatMap(([, parts]) => parts.flatMap((p) => p.segs));
    expect(cuts.some((c) => c.do)).toBe(false);
  });

  it.each(videos)("%s can be played to the end", (_, parts) => {
    const cuts = parts.flatMap((p) => p.segs);
    for (const cut of cuts) {
      expect(cut.b).toBeGreaterThan(cut.a);
      expect(
        [cut.say, cut.do, cut.ask].filter(Boolean).length,
      ).toBeLessThanOrEqual(1);
      for (const step of cut.then ?? []) expect(!!step.say).toBe(!step.do);
      if (cut.ask?.right !== undefined)
        expect(cut.ask.rows[cut.ask.right]).toBeTruthy();
    }
    expect(new Set(parts.map((p) => p.title)).size).toBe(parts.length);
  });
});

describe("the silences that last longer", () => {
  it.each(Object.entries(CALM))(
    "%s: each lies inside one piece of video, away from a stop",
    (id, calm) => {
      const cuts = PARTS[id].flatMap((p) => p.segs);
      for (const [from, to, more] of calm) {
        expect(to - from).toBeGreaterThan(0.05);
        expect(to - from).toBeLessThan(2.5);
        expect(more).toBeLessThanOrEqual(2.5);
        const stops = cuts.filter((c) => c.say || c.do || c.ask);
        expect(stops.some((c) => c.b > from - 0.2 && c.b < to + 0.2)).toBe(
          false,
        );
      }
    },
  );

  it("runs slower only there, and never so slow that it looks broken", () => {
    expect(calmRate([[10, 11, 1]], 9.9)).toBe(1);
    expect(calmRate([[10, 11, 1]], 10.5)).toBe(0.5);
    expect(calmRate([[10, 11, 1]], 11)).toBe(1);
    expect(calmRate([[10, 10.3, 2]], 10.1)).toBe(0.35);
    expect(calmRate(undefined, 5)).toBe(1);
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

describe("the end", () => {
  it("shows one thing you said, never two in one line", () => {
    expect(lastWords(PARTS.CANCELLATIONS)).toBe("I want to go");
    expect(lastWords(PARTS.LIGHT_ARTICULATORY_CONTACT)).toBe("tumble");
  });

  it("shows no words when there were none, or when you chose your own", () => {
    expect(lastWords(PARTS.IDENTIFICATION)).toBe("");
    expect(lastWords(PARTS.FEARED_WORD_APPROACH)).toBe("");
  });
});
