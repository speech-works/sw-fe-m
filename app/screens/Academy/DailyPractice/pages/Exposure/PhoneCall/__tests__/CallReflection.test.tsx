import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { answerProgramLine, saveCallReflection } from "../../../../../../../api/weeklyCall";
import CallReflection from "../CallReflection";

jest.mock("../../../../../../../api/weeklyCall", () => ({ saveCallReflection: jest.fn(), answerProgramLine: jest.fn(() => Promise.resolve()) }));
jest.mock("../../../../components/DonePractice/DoneStage", () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual("react");
  return { DoneStage: forwardRef(({ children }: any, ref: any) => { useImperativeHandle(ref, () => ({ react: () => Promise.resolve(), play: () => Promise.resolve() })); return children; }) };
});
const mockNav = { navigate: jest.fn(), focus: undefined as undefined | (() => void) };
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useIsFocused: () => true,
  useNavigation: () => ({ navigate: mockNav.navigate, addListener: (_: string, f: () => void) => { mockNav.focus = f; return () => {}; } }),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestRenderer = require("react-test-renderer");
const { act } = TestRenderer;
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const save = saveCallReflection as jest.Mock;
const line = answerProgramLine as jest.Mock;
const PROGRAM = { packId: "p1", catalogKey: "speech_toolkit", title: "Speech Toolkit", days: 14, owned: false };
const SITUATION = { practiceId: "s1", name: "Order a pizza" };

let tree: any;
let done: jest.Mock;
const tap = async (label: string) => {
  const hit = tree.root.findAll((n: any) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function")[0]
    ?? tree.root.findAll((n: any) => n.props.label === label && typeof n.props.onPress === "function")[0];
  if (!hit) throw new Error(`no "${label}"`);
  await act(async () => { hit.props.onPress(); await jest.advanceTimersByTimeAsync(800); });
};
const textOf = (n: any): string => (typeof n === "string" ? n : (n?.children ?? []).map(textOf).join(""));
const shows = (words: string) => [tree.toJSON()].flat().map(textOf).join(" ").includes(words);

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  done = jest.fn();
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={METRICS}>
        <CallReflection practiceActivityId="a1" practiceId="s0" pageColor="purple" onContinue={done} />
      </SafeAreaProvider>,
    );
  });
});
afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); });

describe("after a call", () => {
  it("asks what was hardest, then shows the one program about it", async () => {
    save.mockResolvedValue({ program: PROGRAM, situation: SITUATION });
    await tap("Good");
    expect(shows("What was hardest?")).toBe(true);
    await tap("Getting stuck while I speak");
    expect(save).toHaveBeenCalledWith({ practiceActivityId: "a1", felt: "GOOD", hardest: "STUCK" });
    expect(shows("Speech Toolkit")).toBe(true);
    expect(shows("14 days")).toBe(true);
    await tap("Not now");
    expect(line).toHaveBeenCalledWith("a1", "LATER");
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("opens the program once, and the done page waits behind it", async () => {
    save.mockResolvedValue({ program: PROGRAM, situation: null });
    await tap("OK");
    await tap("The fear before I speak");
    act(() => mockNav.focus?.());
    expect(done).not.toHaveBeenCalled();
    await tap("See the program");
    await tap("See the program");
    expect(mockNav.navigate).toHaveBeenCalledTimes(1);
    expect(mockNav.navigate).toHaveBeenCalledWith("ProgramDetail", { catalogKey: "speech_toolkit", packId: "p1" });
    expect(done).not.toHaveBeenCalled();
    act(() => mockNav.focus?.());
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("a hard call offers an easier one and never a program", async () => {
    save.mockResolvedValue({ program: null, situation: SITUATION });
    await tap("Hard");
    expect(shows("What was hardest?")).toBe(false);
    await tap("Yes, easier");
    expect(save).toHaveBeenCalledWith({ practiceActivityId: "a1", felt: "HARD", nextSituation: "EASIER" });
    expect(shows("Order a pizza")).toBe(true);
    await tap("Continue");
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("says so when there is no easier one", async () => {
    save.mockResolvedValue({ program: null, situation: { practiceId: "s0", name: "Ask for store hours" } });
    await tap("Hard");
    await tap("Yes, easier");
    expect(shows("This is the easiest one we have.")).toBe(true);
  });

  it("does not wait for a server that never answers", async () => {
    save.mockReturnValue(new Promise(() => {}));
    await tap("Hard");
    await tap("Keep this one");
    expect(done).not.toHaveBeenCalled();
    await act(async () => { await jest.advanceTimersByTimeAsync(6000); });
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("tries once more, then lets them go on when it cannot be saved", async () => {
    save.mockRejectedValue(new Error("offline"));
    await tap("Good");
    await tap("Nothing today");
    expect(save).toHaveBeenCalledTimes(2);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("can be skipped", async () => {
    await tap("Skip");
    expect(done).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
  });
});
