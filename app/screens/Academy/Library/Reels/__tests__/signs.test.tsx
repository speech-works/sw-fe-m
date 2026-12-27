import React from "react";
// @ts-expect-error: the package ships no types.
import { act, create } from "react-test-renderer";
import { Outro } from "../Outro";
import { Turn } from "../Turn";

let mockHeard = (_now: number, _before: number) => {};
jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: { View },
    runOnJS: (fn: unknown) => fn,
    useAnimatedReaction: (_: unknown, fn: typeof mockHeard) => {
      mockHeard = fn;
    },
    useAnimatedStyle: () => ({}),
    useSharedValue: (value: unknown) => ({ value }),
    withTiming: (value: unknown) => value,
  };
});
jest.mock("react-native-video", () => ({ __esModule: true, default: "Video" }));
jest.mock("../../../../../design-system", () => ({
  easing: {},
  haptics: { medium: jest.fn() },
  space: {},
  spacing: {},
  Text: "Text",
}));
jest.mock("../AnswerRow", () => ({ AnswerRow: "AnswerRow" }));
jest.mock("../LitWord", () => ({ LitWord: "LitWord", wordSize: () => 40 }));
jest.mock("../NextLine", () => ({ NextLine: "NextLine" }));

const value = { value: 0 } as any;

it("the sign to swipe stops when you speak again", () => {
  jest.useFakeTimers();
  let tree: any;
  act(() => {
    tree = create(
      <Turn
        text="cat"
        next="dog"
        level={value}
        lit={value}
        page={value}
        still
        width={390}
        height={800}
        onGoOn={() => {}}
      />,
    );
  });
  const moving = () => tree.root.findByType("NextLine").props.moving;
  act(() => mockHeard(0, -1));
  act(() => void jest.advanceTimersByTime(8000));
  expect(moving()).toBe(true);
  act(() => mockHeard(3, 0));
  expect(moving()).toBe(false);
  act(() => mockHeard(19, 3));
  expect(moving()).toBe(true);
  jest.useRealTimers();
});

it("an outro that could not load does not hold up the end", () => {
  const onDone = jest.fn();
  const outro = (on: boolean) => (
    <Outro on={on} paused={false} still onDone={onDone} />
  );
  let tree: any;
  act(() => {
    tree = create(outro(false));
  });
  act(() => tree.root.findByType("Video").props.onError());
  expect(onDone).not.toHaveBeenCalled();
  act(() => tree.update(outro(true)));
  expect(onDone).toHaveBeenCalledTimes(1);
});
