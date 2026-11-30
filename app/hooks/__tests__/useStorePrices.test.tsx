import React from "react";
// eslint-disable-next-line @typescript-eslint/no-require-imports -- no types for it, same as ErrorFallback.test
const TestRenderer = require("react-test-renderer");
const { act } = TestRenderer;

const mockGetStorePrices = jest.fn();
jest.mock("../../services/purchases", () => ({
  getStorePrices: (...a: unknown[]) => mockGetStorePrices(...a),
}));

// jest hoists the mock above this import
import { useStorePrices, __resetStorePriceCache } from "../useStorePrices";

type Seen = { loading: boolean; ids: string };
function Probe({ ids, seen }: { ids: (string | null)[]; seen: Seen[] }) {
  const { prices, loading } = useStorePrices(ids);
  seen.push({ loading, ids: Object.keys(prices).sort().join("|") });
  return null;
}

describe("useStorePrices: loading (plan screen price fix, 11 and 30 Nov 2026)", () => {
  beforeEach(() => {
    __resetStorePriceCache();
    mockGetStorePrices.mockReset();
  });

  it("says loading on the very first render after the ids arrive, so no fallback price is drawn", async () => {
    let resolve!: (v: Record<string, unknown>) => void;
    mockGetStorePrices.mockReturnValue(new Promise((r) => { resolve = r; }));
    const seen: Seen[] = [];
    let r: any;
    await act(async () => { r = TestRenderer.create(<Probe ids={[null, null]} seen={seen} />); });
    expect(seen[seen.length - 1].loading).toBe(false);          // nothing asked for yet
    const before = seen.length;
    await act(async () => { r.update(<Probe ids={["m", "y"]} seen={seen} />); });
    expect(seen[before].loading).toBe(true);                     // the first render with ids: already loading
    await act(async () => { resolve({ m: { price: 1 }, y: { price: 2 } }); });
    expect(seen[seen.length - 1]).toEqual({ loading: false, ids: "m|y" });
  });

  it("stops loading when the store fails, so the screen never waits for ever", async () => {
    mockGetStorePrices.mockRejectedValue(new Error("no store"));
    const seen: Seen[] = [];
    await act(async () => { TestRenderer.create(<Probe ids={["m"]} seen={seen} />); });
    expect(seen[seen.length - 1]).toEqual({ loading: false, ids: "" });
  });

  it("is not loading at all when the prices are already known", async () => {
    mockGetStorePrices.mockResolvedValue({ m: { price: 1 } });
    await act(async () => { TestRenderer.create(<Probe ids={["m"]} seen={[]} />); });
    const seen: Seen[] = [];
    await act(async () => { TestRenderer.create(<Probe ids={["m"]} seen={seen} />); });
    expect(seen.every((s) => !s.loading)).toBe(true);
  });
});
