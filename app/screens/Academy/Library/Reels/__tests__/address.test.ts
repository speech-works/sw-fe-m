import { forgetAddresses, videoAddress } from "../address";
import { getPremiumVideoUrl } from "../../../../../api/library";

jest.mock("../../../../../api/library", () => ({
  getPremiumVideoUrl: jest.fn(),
}));
const ask = getPremiumVideoUrl as jest.Mock;

describe("the address of a video", () => {
  beforeEach(() => ask.mockReset());

  it("is asked for once, and again when it is wanted fresh", async () => {
    ask.mockResolvedValueOnce({ videoUrl: "one" });
    ask.mockResolvedValueOnce({ videoUrl: "two" });
    expect(await videoAddress("a")).toBe("one");
    expect(await videoAddress("a")).toBe("one");
    expect(ask).toHaveBeenCalledTimes(1);
    expect(await videoAddress("a", true)).toBe("two");
  });

  it("is asked for again after it is too old", async () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(0);
    ask.mockResolvedValue({ videoUrl: "x" });
    await videoAddress("b");
    now.mockReturnValue(51 * 60 * 1000);
    await videoAddress("b");
    expect(ask).toHaveBeenCalledTimes(2);
    now.mockRestore();
  });

  it("is not kept for the next person on this phone", async () => {
    ask.mockResolvedValueOnce({ videoUrl: "hers" });
    ask.mockResolvedValueOnce({ videoUrl: "his" });
    await videoAddress("d");
    forgetAddresses();
    expect(await videoAddress("d")).toBe("his");
  });

  it("is not remembered when it failed", async () => {
    ask.mockRejectedValueOnce(new Error("offline"));
    await expect(videoAddress("c")).rejects.toThrow("offline");
    ask.mockResolvedValueOnce({ videoUrl: "ok" });
    expect(await videoAddress("c")).toBe("ok");
  });
});
