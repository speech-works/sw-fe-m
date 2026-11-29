import { fireLoop, whenReady } from "../fireLoop";

/** Resolves on the next macrotask: by then every pending microtask has run. React draws only between tasks. */
const nextTask = () => new Promise<void>(r => setImmediate(r));

describe("fireLoop: a looping loader never holds the JS thread", () => {
  it("the old loop spins on promises alone when fire() comes back at once (the freeze of 2026-11-30)", async () => {
    // the loop PipMomentSpot had: do { await stage.fire() } while (loop)
    let turns = 0, alive = true;
    const fire = async () => { turns++; if (turns >= 100_000) alive = false; };   // capped, or this test would hang
    const old = (async () => { do { await fire(); } while (alive); })();
    await nextTask();
    // all 100 000 turns ran before a single task could: React never got to draw, the app froze
    expect(turns).toBe(100_000);
    await old;
  });

  it("a turn that comes back at once waits on a real timer before the next", async () => {
    let turns = 0, alive = true;
    const loop = fireLoop({ fire: () => { turns++; }, keepGoing: () => alive, retryMs: 5 });
    await nextTask();
    expect(turns).toBe(1);                            // one turn, then it handed the thread back
    await new Promise(r => setTimeout(r, 40));
    expect(turns).toBeGreaterThan(1);                 // it keeps looping on real time
    expect(turns).toBeLessThan(12);
    alive = false;
    await loop;
  });

  it("picks up the real fire() once the stage has drawn, and then loops on its length", async () => {
    let drawn = false, played = 0, alive = true;
    const stage = { fire: async () => { if (!drawn) return; played++; await new Promise(r => setTimeout(r, 20)); } };
    setTimeout(() => { drawn = true; }, 10);         // React draws the effect a little after it was set
    const loop = fireLoop({ fire: () => stage.fire(), keepGoing: () => alive, retryMs: 5 });
    await new Promise(r => setTimeout(r, 120));
    expect(played).toBeGreaterThanOrEqual(3);
    alive = false;
    await loop;
  });

  it("plays one turn when not looping, with no wait after it", async () => {
    const t0 = Date.now();
    const n = await fireLoop({ fire: () => undefined, keepGoing: () => true, maxTurns: 1, retryMs: 1000 });
    expect(n).toBe(1);
    expect(Date.now() - t0).toBeLessThan(100);
  });

  it("stops when the screen goes away, even mid-wait", async () => {
    let alive = true;
    const loop = fireLoop({ fire: () => undefined, keepGoing: () => alive, retryMs: 30 });
    await nextTask();
    alive = false;
    expect(await loop).toBe(1);
  });

  it("a loader that mounts, unmounts and mounts again quickly (Buddy's pager) never spins", async () => {
    // each mount is its own loop with its own alive flag; the stage is never drawn in time, so every fire() comes back at once
    let turns = 0;
    const mount = () => { const life = { alive: true }; const done = fireLoop({ fire: () => { turns++; }, keepGoing: () => life.alive, retryMs: 5 }); return { life, done }; };
    const loops = [];
    for (let i = 0; i < 6; i++) {
      const m = mount(); loops.push(m);
      await nextTask();                               // still answers between mounts: nothing spun
      m.life.alive = false;                           // its page went away
    }
    const last = mount(); loops.push(last);
    await nextTask();
    expect(turns).toBe(7);                            // one turn per mount, then each handed the thread back
    last.life.alive = false;
    await Promise.all(loops.map(l => l.done));
  });

  it("tells each turn its number (the sound goes quiet after loopSound turns)", async () => {
    const seen: number[] = [];
    await fireLoop({ fire: () => undefined, keepGoing: () => true, onTurn: n => seen.push(n), maxTurns: 4, retryMs: 1 });
    expect(seen).toEqual([0, 1, 2, 3]);
  });
});

describe("whenReady: the stage never answers 'nothing' at once", () => {
  it("plays at once when the effect is already drawn", () => {
    let got: string | null | undefined;
    whenReady(() => "fx", v => { got = v; });
    expect(got).toBe("fx");
  });
  it("waits on a real timer for an effect that is not drawn yet, then plays it", async () => {
    let fx: string | null = null, got: string | null | undefined;
    whenReady(() => fx, v => { got = v; }, { stepMs: 5, maxMs: 500 });
    await nextTask();
    expect(got).toBeUndefined();                      // nothing yet, and it did not answer at once
    fx = "drawn";
    await new Promise(r => setTimeout(r, 30));
    expect(got).toBe("drawn");
  });
  it("gives up after maxMs, on a timer, never at once", async () => {
    let got: string | null | undefined;
    const t0 = Date.now();
    whenReady(() => null, v => { got = v; }, { stepMs: 5, maxMs: 40 });
    await nextTask();
    expect(got).toBeUndefined();
    await new Promise(r => setTimeout(r, 80));
    expect(got).toBeNull();
    expect(Date.now() - t0).toBeGreaterThanOrEqual(40);
  });
  it("stops checking when cancelled (the stage unmounted)", async () => {
    let calls = 0;
    const cancel = whenReady(() => { calls++; return null; }, () => undefined, { stepMs: 5, maxMs: 1000 });
    await new Promise(r => setTimeout(r, 20));
    cancel();
    const seen = calls;
    await new Promise(r => setTimeout(r, 30));
    expect(calls).toBe(seen);
  });
});
