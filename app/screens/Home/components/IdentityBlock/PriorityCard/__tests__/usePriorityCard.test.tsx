import React from "react";
// @ts-expect-error: the package ships no types.
import { act, create } from "react-test-renderer";
import type { HomePriorityCard } from "../../../../../../api/homeCards";
import { usePriorityCard, type PriorityCardHook } from "../usePriorityCard";

const mockFetch = jest.fn();
const mockAck = jest.fn();
jest.mock("../../../../../../api/homeCards", () => ({
  fetchPriorityCard: () => mockFetch(),
  ackPriorityCard: (...a: unknown[]) => mockAck(...a),
}));
jest.mock("@react-navigation/native", () => ({
  useFocusEffect: (run: () => void) => jest.requireActual("react").useEffect(run, [run]),
}));
jest.mock("../intents", () => ({ isKnownIntent: () => true, SHEET_INTENT: "SHEET" }));

const page = (key: string) => ({ key, intent: "OPEN", actions: [] }) as unknown as HomePriorityCard;

async function folder(...keys: string[]) {
  const [front, ...rest] = keys.map(page);
  mockFetch.mockResolvedValue({ card: front, queued: rest });
  let now!: PriorityCardHook;
  const Probe = () => {
    now = usePriorityCard();
    return null;
  };
  await act(async () => {
    create(<Probe />);
  });
  return {
    keys: () => [now.card, ...now.queued].map((c) => c?.key ?? null),
    put: (key: string, reason: "tapped" | "skipped" | "snoozed") =>
      act(() => now.acknowledge(page(key), reason)),
  };
}

describe("putting a page of the folder away", () => {
  it.each(["skipped", "snoozed"] as const)("front page %s: the next one takes its place", async (reason) => {
    const f = await folder("a", "b", "c");
    f.put("a", reason);
    expect(f.keys()).toEqual(["b", "c"]);
    f.put("b", reason);
    expect(f.keys()).toEqual(["c"]);
    f.put("c", reason);
    expect(f.keys()).toEqual([null]);
  });

  it("a page behind it: the front stays", async () => {
    const f = await folder("a", "b", "c");
    f.put("b", "skipped");
    expect(f.keys()).toEqual(["a", "c"]);
  });

  it("a tap keeps every page", async () => {
    const f = await folder("a", "b");
    f.put("a", "tapped");
    expect(f.keys()).toEqual(["a", "b"]);
  });
});
