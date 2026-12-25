import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import {
  radius,
  spacing,
  useTheme,
  withAlpha,
} from "../../../../design-system";

const TALL = 34;

interface PartMarksProps {
  count: number;
  now: number;
  /** How far this part has played, 0 to 1. */
  played: SharedValue<number>;
}

/** The parts, one under the other, because you swipe up and down. The tall one fills as it plays. */
export const PartMarks: React.FC<PartMarksProps> = ({ count, now, played }) => {
  const { colors } = useTheme();
  const white = colors.text.primary;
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
        <View
          key={i}
          style={[
            styles.mark,
            i === now && styles.tall,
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
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  marks: { alignItems: "center", gap: spacing.sm },
  mark: { width: 6, height: 6, borderRadius: radius.full, overflow: "hidden" },
  tall: { height: TALL },
});
