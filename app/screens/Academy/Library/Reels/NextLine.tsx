import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import PressableScale from "../../../../components/PressableScale";
import {
  duration,
  easing,
  Icon,
  icons,
  size,
  spacing,
  Text,
  useOnScreen,
  useTheme,
} from "../../../../design-system";
import { useTap } from "./useTap";

/** One rise and its rest. */
const PERIOD = 2600;
/** How far the two arrows lie apart, and how far everything moves. */
const APART = 9;
const TRAVEL = 12;
const WORDS = 7;
const PAGE = 26;

/** 0 before `from`, 1 after `to`, with a soft start and end. */
const soft = (t: number, from: number, to: number) => {
  "worklet";
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
};
/** Up, and softly back down. */
const rise = (t: number) => {
  "worklet";
  return soft(t, 0.1, 0.36) - soft(t, 0.44, 0.8);
};

/** What comes next, with the sign to swipe up. A tap goes on too. */
export const NextLine: React.FC<{
  text: string;
  /** It is time to go on, so the sign moves. */
  moving: boolean;
  onPress: () => void;
  /** How far the page is lifted. Without it the page stays, because there is still something to tap. */
  page?: SharedValue<number>;
  label?: string;
}> = ({ text, moving, onPress, page, label }) => {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const seen = useOnScreen();
  const tap = useTap(onPress);
  const on = moving && seen && !still;
  const t = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    t.value = 0;
    t.value = withRepeat(
      withTiming(1, { duration: PERIOD, easing: easing.linear }),
      -1,
    );
    return () => cancelAnimation(t);
  }, [on, t]);

  // The whole page lifts a little, so you feel that it can be swiped.
  useAnimatedReaction(
    () => (on ? rise(t.value) : null),
    (up) => {
      if (up !== null && page) page.value = -PAGE * up;
    },
  );
  useEffect(() => {
    if (!on || !page) return;
    return () => {
      page.value = withTiming(0, { duration: duration.base });
    };
  }, [on, page]);
  const line = useAnimatedStyle(() => ({
    transform: [{ translateY: on ? -WORDS * rise(t.value) : 0 }],
  }));
  // The arrows go on ahead of the page, and come back from below.
  const arrows = useAnimatedStyle(() => {
    if (!on) return { opacity: 1, transform: [{ translateY: 0 }] };
    const gone = soft(t.value, 0.34, 0.56);
    const back = soft(t.value, 0.66, 0.9);
    const left = t.value < 0.6;
    return {
      opacity: left ? 1 - gone : back,
      transform: [
        {
          translateY: left
            ? -TRAVEL * soft(t.value, 0.14, 0.56)
            : TRAVEL * (1 - back),
        },
      ],
    };
  });

  return (
    <PressableScale
      {...tap}
      accessibilityRole="button"
      accessibilityLabel={label ?? text}
    >
      <Animated.View style={[styles.next, line]}>
        <Text
          variant="title"
          color="primary"
          numberOfLines={1}
          style={styles.text}
        >
          {text}
        </Text>
        <Animated.View style={arrows}>
          {[0, 1].map((i) => (
            <View key={i} style={i ? styles.lower : undefined}>
              <Icon
                name={icons.chevronUp}
                size={size.iconLg}
                color={colors.text.primary}
              />
            </View>
          ))}
        </Animated.View>
      </Animated.View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  next: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.lg,
  },
  text: { flexShrink: 1 },
  lower: { marginTop: APART - size.iconLg },
});
