// jest hoists the jest.mock calls below above this import
import { playSfx, preloadSfx } from "../sfx";

const mockCreateAsync = jest.fn(async () => {
  await new Promise(r => setTimeout(r, 10));        // a real load takes a moment
  return { sound: { setVolumeAsync: jest.fn(), replayAsync: jest.fn() } };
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
