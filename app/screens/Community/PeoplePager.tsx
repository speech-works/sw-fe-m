import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { spring } from "../../design-system/motion";

export type PeoplePage = "waiting" | "discover";

/**
 * ===========================================================================
 * PEOPLE'S TWO HALVES, AS ONE ROW THAT SLIDES (review F1 B, 2026-11-30)
 * ---------------------------------------------------------------------------
 * Waiting and Discover used to be a horizontal ScrollView, and the tab and the
 * pager each wrote to the other: a tap scrolled the pager, and EVERY scroll
 * that settled wrote its page back to the tab, the app's own animated scrolls
 * included. A tap that cut one of those short was undone by it (taps
 * Discover, Waiting, Discover ended on Waiting on a Galaxy S22), and now and
 * then the tab and the list disagreed outright.
 *
 * So the row is the Programs pager (screens/Programs/index.tsx), copied: one
 * value, `page`, owned by the screen. The row only ever follows it. The one
 * thing that writes back is a swipe the person made, once it is released,
 * through `onSwipe`. There is no scroll view between the pages, so there is
 * no second position that could disagree.
 *
 * It mounts ON its page (review F2 A): the row starts where `page` says rather
 * than at Waiting with a slide to Discover on every open. After that, a change
 * of `page` springs it there.
 * ===========================================================================
 */
export function PeoplePager({
  page,
  width,
  onSwipe,
  left,
  right,
}: {
  page: PeoplePage;
  width: number;
  /** Only a released swipe that lands on the other half. Taps go through `page`. */
  onSwipe: (next: PeoplePage) => void;
  left: React.ReactNode;
  right: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const index = page === "discover" ? 1 : 0;
  // Starts on its page: no slide on open.
  const x = useSharedValue(-index * width);
  const startX = useSharedValue(0);

  // The page drives the row. Taps, the dock and the screen all arrive here.
  useEffect(() => {
    const target = -index * width;
    x.value = reduced ? target : withSpring(target, spring.gentle);
  }, [index, width, reduced, x]);

  const pan = Gesture.Pan()
    // The Programs pager's numbers, unchanged: it may not claim the gesture
    // until the finger has gone 20 points sideways, and gives up once it has
    // gone 8 points down, so a mostly vertical drag always scrolls the list.
    .activeOffsetX([-20, 20])
    .failOffsetY([-8, 8])
    .onBegin(() => {
      // From wherever the row is, so grabbing it mid-flight catches it.
      startX.value = x.value;
    })
    .onUpdate((e) => {
      const raw = startX.value + e.translationX;
      const min = -width;
      // Rubber band past either end, at a quarter rate.
      x.value =
        raw > 0 ? raw * 0.25 : raw < min ? min + (raw - min) * 0.25 : raw;
    })
    .onEnd((e) => {
      // Where it would come to rest at its speed, so a short flick still turns the page.
      const projected = x.value + e.velocityX * 0.15;
      const next = projected < -width / 2 ? 1 : 0;
      x.value = reduced
        ? -next * width
        : withSpring(-next * width, spring.gentle);
      if (next !== index) runOnJS(onSwipe)(next === 1 ? "discover" : "waiting");
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={styles.viewport} collapsable={false}>
        <Animated.View style={[styles.row, { width: width * 2 }, rowStyle]}>
          <View style={{ width }}>{left}</View>
          <View style={{ width }}>{right}</View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, overflow: "hidden" },
  row: { flex: 1, flexDirection: "row" },
});
