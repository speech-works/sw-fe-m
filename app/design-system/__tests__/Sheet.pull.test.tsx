import React from "react";
import { Keyboard, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Sheet } from "../components/Sheet";

// Jest has no native animation driver, so the slide runs in JS here.
jest.mock("react-native/src/private/animated/NativeAnimatedHelper", () => {
  const real = jest.requireActual("react-native/src/private/animated/NativeAnimatedHelper");
  return { __esModule: true, default: { ...real.default, shouldUseNativeDriver: () => false } };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TestRenderer = require("react-test-renderer");
const { act } = TestRenderer;
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const TOP = 400;

type Props = Partial<React.ComponentProps<typeof Sheet>>;
const ui = (props: Props) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <Sheet visible onClose={() => {}} {...props}><Text>hello</Text></Sheet>
  </SafeAreaProvider>
);

/** One finger, as the touch system hands it to a PanResponder. */
function finger(y0: number) {
  let t = 1000;
  let y = y0;
  const bank: any = { touchActive: true, startPageX: 100, startPageY: y0, startTimeStamp: t, currentPageX: 100, currentPageY: y0, currentTimeStamp: t, previousPageX: 100, previousPageY: y0, previousTimeStamp: t };
  const history: any = { touchBank: [bank], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: t };
  const event = () => ({ nativeEvent: { touches: [{}], changedTouches: [{}], pageY: y }, touchHistory: history, persist() {} });
  return {
    event,
    to(next: number, ms = 100) {
      t += ms;
      Object.assign(bank, { previousPageY: y, previousTimeStamp: bank.currentTimeStamp, currentPageY: next, currentTimeStamp: t });
      y = next;
      history.mostRecentTimeStamp = t;
      return event();
    },
  };
}

let tree: any;
function open(props: Props) {
  act(() => { tree = TestRenderer.create(ui(props)); });
  act(() => { jest.advanceTimersByTime(600); });
  const slab = () => tree.root.findAll((n: any) => typeof n.type === "string" && n.props.onMoveShouldSetResponder)[0];
  act(() => slab().props.onLayout({ nativeEvent: { layout: { x: 0, y: TOP, width: 390, height: 444 } } }));
  /** Returns false when the sheet did not take the drag. */
  const drag = (from: number, by: number, onTheWay?: () => void) => {
    const f = finger(TOP + from);
    // In the order the touch system asks. As inside a real Modal: no claim on landing, no more questions.
    slab().props.onStartShouldSetResponderCapture(f.event());
    if (!slab().props.onStartShouldSetResponder(f.event())) return false;
    act(() => {
      slab().props.onResponderGrant(f.event());
      slab().props.onResponderMove(f.to(TOP + from + 10));
      slab().props.onResponderMove(f.to(TOP + from + by + 10));
    });
    onTheWay?.();
    const at = f.to(TOP + from + by + 10, 300);
    act(() => { slab()?.props.onResponderRelease(at); });
    return true;
  };
  const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
  const set = (p: Props) => act(() => { tree.update(ui({ ...props, ...p })); });
  const shift = () => {
    const style = [slab().props.style].flat(Infinity).filter(Boolean);
    return Object.assign({}, ...style).transform[0].translateY;
  };
  return { drag, wait, set, slab, shift, gone: () => slab() === undefined };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); jest.restoreAllMocks(); });

describe("pulling a sheet down", () => {
  it("asks its owner to close, once, and goes away", () => {
    const onClose = jest.fn();
    const onDismissed = jest.fn();
    const s = open({ onClose, onDismissed });
    expect(s.drag(20, 200)).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    s.set({ visible: false, onClose, onDismissed });
    s.wait(600);
    expect(s.gone()).toBe(true);
    expect(onDismissed).toHaveBeenCalledTimes(1);
  });

  it("a small pull closes nothing and the sheet goes back", () => {
    const onClose = jest.fn();
    const s = open({ onClose });
    s.drag(20, 40);
    s.wait(600);
    expect(onClose).not.toHaveBeenCalled();
    expect(s.shift()).toBe(0);
  });

  it("a sheet that will not close comes back up and can be pulled again", () => {
    const onClose = jest.fn();
    const s = open({ onClose });
    s.drag(20, 200);
    expect(s.drag(20, 200)).toBe(false); // still deciding: a second pull does nothing
    s.wait(1000);
    expect(s.shift()).toBe(0);
    expect(s.drag(20, 200)).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("still goes away when it closes by itself under the finger", () => {
    const onClose = jest.fn();
    const s = open({ onClose });
    s.drag(20, 60, () => s.set({ visible: false, onClose }));
    s.wait(1000);
    expect(s.gone()).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("opens in place again after a pull closed it", () => {
    const s = open({});
    s.drag(20, 200);
    s.set({ visible: false });
    s.wait(600);
    s.set({ visible: true });
    s.wait(600);
    expect(s.shift()).toBe(0);
  });

  it("never starts from the content, nor from the title while someone types", () => {
    const s = open({});
    expect(s.drag(250, 200)).toBe(false);
    jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
    expect(s.drag(80, 200)).toBe(false);
  });

  it("while someone types, a pull only puts the keyboard away", () => {
    const onClose = jest.fn();
    const up = jest.spyOn(Keyboard, "isVisible").mockReturnValue(true);
    const hide = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => { up.mockReturnValue(false); });
    const s = open({ onClose });
    expect(s.drag(20, 200)).toBe(true);
    s.wait(1000);
    expect(hide).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(s.shift()).toBe(0);
    s.drag(20, 200);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
