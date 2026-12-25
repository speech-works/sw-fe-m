import { COVERS } from "../covers";
import { PARTS, SHORT_NAME } from "../cuts";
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
    const heard = listen(3, [...quiet(8), ...voice(2), ...quiet(60), ...voice(3)]);
    const light = heard.map((h) => h.lit);
    expect(light[7]).toBe(0);
    expect(light[9]).toBeGreaterThan(0);
    expect(light[69]).toBe(light[9]);
    expect(light[light.length - 1]).toBe(1);
  });

  it("stays dark in a quiet room", () => {
    expect(listen(3, quiet(100)).every((h) => h.lit === 0 && h.level === 0)).toBe(true);
  });

  it("does not take a noisy room for a voice, but still hears a voice in it", () => {
    // A fan close by, as measured: it moves a few dB around -30.
    const fan = Array.from({ length: 100 }, (_, i) => -30 + 3 * Math.sin(i * 1.7));
    expect(listen(3, [...quiet(4), ...fan]).every((h) => h.lit === 0)).toBe(true);
    const spoken = listen(3, [...quiet(4), ...fan, ...Array<number>(6).fill(-16)]);
    expect(spoken[spoken.length - 1].lit).toBe(1);
  });

  it("catches up when you spoke before the first quiet moment", () => {
    const light = listen(3, [...quiet(4), ...voice(20), ...quiet(6)]).map((h) => h.lit);
    expect(light[light.length - 1]).toBe(1);
  });

  it("does not take the end of the teacher's voice for yours", () => {
    // Measured in the app with nobody speaking: the last word fades, then the room.
    const nobody = [
      -13, -15, -18, -23, -25, -28, -31, -34, -36, -38, -41, -43, -45, -39, -39, -41, -43, -42, -41, -43, -39, -38,
      -39, -41, -36, -38, -33, -34, -32, -33, -35, -34, -35, -37, -38, -40, -37, -36, -36, -34, -36, -38, -40, -42,
      -40, -42, -44, -35, -37, -39, -40, -42, -39, -37, -39, -39, -41, -43, -45, -46, -48, -46, -44, -47,
    ];
    expect(listen(22, nobody).pop()!.lit).toBeLessThan(0.15);
    expect(listen(22, [...nobody, ...voice(18)]).pop()!.lit).toBe(1);
  });

  it("hears you when you start while the teacher's voice still fades", () => {
    expect(listen(3, [-13, -15, -18, -21, -24, -27, ...voice(6)]).pop()!.lit).toBe(0);
    expect(listen(3, [-13, -15, -18, -21, -24, -27, ...voice(6), ...quiet(6)]).pop()!.lit).toBe(1);
  });

  it("asks for more voice for a sentence than for one sound", () => {
    const after = (letters: number) => listen(letters, [...quiet(8), ...voice(4)]).pop()!.lit;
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

  it.each(videos)("%s plays whole: nothing is left out between two parts", (_, parts) => {
    const cuts = parts.flatMap((p) => p.segs);
    cuts.slice(1).forEach((cut, i) => expect(cut.a).toBe(cuts[i].b));
    // Only the logo at the start is skipped.
    expect(cuts[0].a).toBeLessThan(10);
  });

  it.each(videos)("%s can be played to the end", (_, parts) => {
    const cuts = parts.flatMap((p) => p.segs);
    expect(cuts.some((c) => c.say || c.ask)).toBe(true);
    for (const cut of cuts) {
      expect(cut.b).toBeGreaterThan(cut.a);
      expect(!!(cut.say && cut.ask)).toBe(false);
      if (cut.ask?.right !== undefined) expect(cut.ask.rows[cut.ask.right]).toBeTruthy();
    }
    expect(new Set(parts.map((p) => p.title)).size).toBe(parts.length);
  });
});

describe("the picture", () => {
  const phones: [string, number, number, number][] = [
    ["small", 375, 667, 0],
    ["usual", 402, 874, 34],
    ["large", 440, 956, 34],
    ["narrow Android", 360, 800, 24],
  ];
  it.each(phones)("fills a %s phone from side to side, above the dots", (_, w, h, bottom) => {
    for (const tall of [true, false]) {
      const f = videoFrame(tall, w, h, bottom);
      expect(f.x).toBeLessThanOrEqual(0.5);
      expect(f.x + f.width).toBeGreaterThanOrEqual(w - 0.5);
      expect(f.floor).toBeLessThanOrEqual(h - bottom - 60);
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
    expect(homeReel(reels, ["A", "B", "C"])).toEqual({ reel: reels[2], isNew: false });
  });

  it("never shows a video on Home that has not opened", () => {
    expect(homeReel([reel("D", "2027-01-07")], [])).toBeNull();
  });

  it("puts the newest first on Explore and the next one last", () => {
    expect(rowReels(reels).map((r) => r.techniqueId)).toEqual(["C", "B", "A", "D"]);
    expect(rowReels(reels, 2).map((r) => r.techniqueId)).toEqual(["C", "B", "D"]);
  });
});

describe("the end", () => {
  it("shows one thing you said, never two in one line", () => {
    expect(lastWords(PARTS.CANCELLATIONS)).toBe("I want to go");
    expect(lastWords(PARTS.LIGHT_ARTICULATORY_CONTACT)).toBe("I have a big black dog");
  });

  it("shows no words when there were none, or when you chose your own", () => {
    expect(lastWords(PARTS.IDENTIFICATION)).toBe("");
    expect(lastWords(PARTS.FEARED_WORD_APPROACH)).toBe("");
  });
});
