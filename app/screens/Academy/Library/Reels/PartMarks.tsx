import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import {
  duration,
  easing,
  radius,
  spacing,
  useTheme,
  withAlpha,
} from "../../../../design-system";

const TALL = 34;
/** Half a breath of the mark while the video waits. */
const BREATH = 900;

interface PartMarksProps {
  count: number;
  now: number;
  /** How far this part has played, 0 to 1. */
  played: SharedValue<number>;
  /** The video waits for the internet: the tall one breathes. */
  waiting: boolean;
}

/** The parts, one under the other, because you swipe up and down. The tall one fills as it plays. */
export const PartMarks: React.FC<PartMarksProps> = ({
  count,
  now,
  played,
  waiting,
}) => {
  const { colors } = useTheme();
  const white = colors.text.primary;
  const still = useReducedMotion();
  const breath = useSharedValue(1);
  useEffect(() => {
    breath.value =
      waiting && !still
        ? withRepeat(
            withTiming(0.35, { duration: BREATH, easing: easing.loop }),
            -1,
            true,
          )
        : withTiming(1, { duration: duration.base });
    return () => cancelAnimation(breath);
  }, [waiting, still, breath]);
  const breathing = useAnimatedStyle(() => ({ opacity: breath.value }));
  const fill = useAnimatedStyle(() => ({
    height: 6 + (TALL - 6) * played.value,
  }));
  return (
    <View
      accessible
      accessibilityLabel={`Part ${now + 1} of ${count}`}
      style={styles.marks}
    >
      {Array.from({ length: count }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            styles.mark,
            i === now && styles.tall,
            i === now && breathing,
            {
              backgroundColor:
                i < now ? colors.action.primary : withAlpha(white, 0.5),
            },
          ]}
        >
          {i === now ? (
            <Animated.View
              style={[
                styles.mark,
                { backgroundColor: colors.action.primary },
                fill,
              ]}
            />
          ) : null}
        </Animated.View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  marks: { alignItems: "center", gap: spacing.sm },
  mark: { width: 6, height: 6, borderRadius: radius.full, overflow: "hidden" },
  tall: { height: TALL },
});
