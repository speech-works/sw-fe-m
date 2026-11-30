// jest hoists the jest.mock calls below above this import
import { playSfx, preloadSfx, SFX_IDLE_MS } from "../sfx";

const mockSounds: { unloadAsync: jest.Mock }[] = [];
const mockCreateAsync = jest.fn(async () => {
  await new Promise(r => setTimeout(r, 10));        // a real load takes a moment
  const sound = { setVolumeAsync: jest.fn(), replayAsync: jest.fn(), unloadAsync: jest.fn(async () => undefined) };
  mockSounds.push(sound);
  return { sound };
});
jest.mock("expo-av", () => ({ Audio: { setAudioModeAsync: jest.fn(async () => undefined), Sound: { createAsync: (...a: unknown[]) => mockCreateAsync(...(a as [])) } } }));
jest.mock("expo-application", () => ({ applicationId: "com.speechworks.app" }));

describe("sfx: one player per sound", () => {
  it("two loaders that open together share one load (no stray player)", async () => {
    await Promise.all([preloadSfx(["pop", "tick"]), preloadSfx(["pop"]), playSfx("pop")]);
    expect(mockCreateAsync).toHaveBeenCalledTimes(2);   // pop once, tick once
    await preloadSfx(["pop"]);
    expect(mockCreateAsync).toHaveBeenCalledTimes(2);   // cached
  });
});

describe("sfx: a sound that has gone quiet is let go (memory profile M2)", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

  it("stays loaded while it keeps playing, unloads once it has been quiet, and loads again when needed", async () => {
    const p = preloadSfx(["boing"]);
    await jest.advanceTimersByTimeAsync(10);          // the load
    await p;
    const before = mockCreateAsync.mock.calls.length;
    const boing = mockSounds[mockSounds.length - 1];
    for (let i = 0; i < 4; i++) {                      // a looping loader: a play every 5 s
      await jest.advanceTimersByTimeAsync(5_000);
      await playSfx("boing");
    }
    expect(boing.unloadAsync).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(SFX_IDLE_MS - 1);
    expect(boing.unloadAsync).not.toHaveBeenCalled();  // not yet
    await jest.advanceTimersByTimeAsync(1);
    await flush();
    expect(boing.unloadAsync).toHaveBeenCalledTimes(1); // the decoder is let go
    const again = playSfx("boing");
    await jest.advanceTimersByTimeAsync(10);
    await again;
    expect(mockCreateAsync.mock.calls.length).toBe(before + 1); // loaded again on the next play
  });
});
