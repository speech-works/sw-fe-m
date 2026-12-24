import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { answerWhatNext, getNextPrograms, getWhatNext } from "../../../api/whatNext";
import { goHome } from "../../../util/functions/navigation";
import { PRIORITY_CARD_INTENTS } from "../../Home/components/IdentityBlock/PriorityCard/intents";
import { ProgramEnding } from "../ProgramEnding";

jest.mock("../../../api/whatNext", () => ({
  getWhatNext: jest.fn(),
  getNextPrograms: jest.fn(),
  answerWhatNext: jest.fn(() => Promise.resolve()),
}));
jest.mock("../../../util/functions/navigation", () => ({ goHome: jest.fn() }));
const mockPlay = jest.fn(() => Promise.resolve());
jest.mock("../../Academy/DailyPractice/components/DonePractice/DoneStage", () => {
  const { forwardRef, useEffect, useImperativeHandle } = jest.requireActual("react");
  return {
    DoneStage: forwardRef(({ children, onReady, top }: any, ref: any) => {
      useImperativeHandle(ref, () => ({ react: () => Promise.resolve(), play: mockPlay }));
      useEffect(() => onReady?.(), []);
      return [top, children];
    }),
  };
});
const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useIsFocused: () => true,
  useNavigation: () => ({ navigate: mockNavigate, addListener: () => () => {} }),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestRenderer = require("react-test-renderer");
const { act } = TestRenderer;
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const GOALS: any[] = [
  { id: "g1", text: "Call the bank", answerType: "deed", reportStyle: "did_it", report: "FULL", closedAt: "2026-12-24T08:00:00Z" },
  { id: "g2", text: "They will laugh", answerType: "prediction", reportStyle: "came_true", report: "NONE", closedAt: "2026-12-24T08:00:00Z" },
];
const PROGRAM = { packId: "p1", catalogKey: "interview_ready", title: "Interview Ready", days: 10, owned: false, reason: "You have an interview coming up" };

let tree: any;
const show = async (props: object = {}) => {
  await act(async () => {
    tree = TestRenderer.create(
      <SafeAreaProvider initialMetrics={METRICS}>
        <ProgramEnding packId="done" goals={GOALS} {...props} />
      </SafeAreaProvider>,
    );
    await jest.advanceTimersByTimeAsync(800);
  });
};
const button = (label: string) =>
  tree.root.findAll((n: any) => [n.props.accessibilityLabel, n.props.label].includes(label) && typeof n.props.onPress === "function")[0];
const tap = async (label: string) => {
  const hit = button(label);
  if (!hit) throw new Error(`no "${label}"`);
  await act(async () => { hit.props.onPress(); await jest.advanceTimersByTimeAsync(800); });
};
const textOf = (n: any): string => (typeof n === "string" ? n : (n?.children ?? []).map(textOf).join(""));
const shows = (words: string) => [tree.toJSON()].flat().map(textOf).join(" ").includes(words);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  (getWhatNext as jest.Mock).mockResolvedValue({ title: "The Panic Button", ask: true });
  (getNextPrograms as jest.Mock).mockResolvedValue([PROGRAM]);
});
afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); });

describe("the end of a program", () => {
  it("shows their own goals and answers, then asks once", async () => {
    await show();
    expect(shows("You finished\nThe Panic Button")).toBe(true);
    expect(shows("Call the bank")).toBe(true);
    expect(shows("They will laugh")).toBe(true);
    expect(shows("It did not")).toBe(true);
    expect(mockPlay).toHaveBeenCalledTimes(1);
    expect(button("Go back")).toBeUndefined();
    await tap("What next?");
    expect(getNextPrograms).not.toHaveBeenCalled();
    expect(goHome).not.toHaveBeenCalled();
  });

  it("only says Done when we must not ask", async () => {
    (getWhatNext as jest.Mock).mockResolvedValue({ title: "The Panic Button", ask: false });
    await show();
    expect(button("What next?")).toBeUndefined();
    await tap("Done");
    expect(goHome).toHaveBeenCalledTimes(1);
  });

  it("goes home when nothing loads", async () => {
    (getWhatNext as jest.Mock).mockRejectedValue(new Error("offline"));
    await show();
    await tap("Done");
    expect(goHome).toHaveBeenCalledTimes(1);
  });

  it("from Home's card it starts at the question, with no second celebration", async () => {
    await show({ questionOnly: true, goals: [] });
    expect(shows("You finished")).toBe(false);
    await tap("Go back");
    expect(goHome).toHaveBeenCalledTimes(1);
    expect(answerWhatNext).not.toHaveBeenCalled();
    expect(mockPlay).not.toHaveBeenCalled();
    await tap("An interview");
    expect(shows("Interview Ready")).toBe(true);
    await tap("Not now");
    expect(answerWhatNext).toHaveBeenCalledWith("done", null);
    expect(goHome).toHaveBeenCalledTimes(2);
  });
});

describe("Home's card", () => {
  it("goes home at once when the question was answered already", async () => {
    (getWhatNext as jest.Mock).mockResolvedValue({ title: "The Panic Button", ask: false });
    await show({ questionOnly: true, goals: [] });
    expect(goHome).toHaveBeenCalledTimes(1);
  });

  const nav = { navigate: jest.fn() };
  it("opens the question for the program the server names, and nothing without one", () => {
    PRIORITY_CARD_INTENTS.WHAT_NEXT(nav, { packId: "done" });
    expect(nav.navigate).toHaveBeenCalledWith("Root", expect.objectContaining({
      params: { screen: "ProgramEnding", params: { packId: "done", questionOnly: true } },
    }));
    nav.navigate.mockClear();
    PRIORITY_CARD_INTENTS.WHAT_NEXT(nav, { packId: "" });
    expect(nav.navigate).not.toHaveBeenCalled();
  });
});
