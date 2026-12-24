import React, { useCallback, useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  duration,
  easing,
  spacing,
  useMotion,
} from "../../../../../design-system";

/** The sheet grows and shrinks to the next step, and he moves with its edge. */
export const StepBox: React.FC<{ step: string; children: React.ReactNode }> = ({
  step,
  children,
}) => {
  const { reduced } = useMotion();
  const height = useSharedValue(-1);
  const shown = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    shown.value = 0;
    shown.value = withTiming(1, {
      duration: duration.reveal,
      easing: easing.out,
    });
  }, [shown, step]);
  const onHeight = useCallback(
    (h: number) => {
      height.value =
        height.value < 0 || reduced
          ? h
          : withTiming(h, { duration: duration.reveal, easing: easing.out });
    },
    [height, reduced],
  );
  const box = useAnimatedStyle(() =>
    height.value < 0 ? {} : { height: height.value },
  );
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Animated.View style={box}>
      <Animated.View
        style={[styles.step, fade]}
        onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  step: { gap: spacing["2xl"], flexShrink: 0 },
});
