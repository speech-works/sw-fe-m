import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import PressableScale from "../../../../components/PressableScale";
import {
  haptics,
  Icon,
  icons,
  size,
  spacing,
  Text,
  useTheme,
} from "../../../../design-system";
import { LitWord, wordSize } from "./LitWord";

interface TurnProps {
  text: string;
  /** How to do it, in a few words. */
  cue?: string;
  /** Nothing to say aloud. */
  silent?: boolean;
  /** What comes after it: the next words, or the next part. */
  next: string;
  /** How loud you are now, 0 to 1. */
  level: SharedValue<number>;
  /** How far your voice has come, 0 to 1. */
  lit: SharedValue<number>;
  /** Reduced motion. */
  still: boolean;
  width: number;
  height: number;
  onGoOn: () => void;
}

/** Your turn: the words in a quiet space of their own. Only the line below, or a swipe, goes on. */
export const Turn: React.FC<TurnProps> = ({
  text,
  cue,
  silent = false,
  next,
  level,
  lit,
  still,
  width,
  height,
  onGoOn,
}) => {
  const { colors } = useTheme();
  useEffect(() => {
    haptics.medium();
  }, []);
  // It can always be tapped. It only becomes brighter when your voice is through.
  const ready = useAnimatedStyle(() => ({
    opacity: 0.62 + 0.38 * Math.max(0, (lit.value - 0.8) / 0.2),
  }));
  return (
    <View style={styles.turn}>
      <View>
        <Text variant="title" color="accent" style={styles.you}>
          Now you
          {cue ? (
            <Text variant="title" color="primary">
              {`, ${cue}`}
            </Text>
          ) : null}
        </Text>
        <LitWord
          text={text}
          silent={silent}
          size={wordSize(text, width - spacing.xl * 2, height)}
          level={level}
          lit={lit}
          still={still}
        />
      </View>
      <PressableScale
        onPress={onGoOn}
        accessibilityRole="button"
        accessibilityLabel={`Go on. Next: ${next}`}
      >
        <Animated.View style={[styles.next, ready]}>
          <Text
            variant="title"
            color="primary"
            numberOfLines={1}
            style={styles.nextText}
          >
            {next}
          </Text>
          <Icon
            name={icons.chevronUp}
            size={size.icon}
            color={colors.text.primary}
          />
        </Animated.View>
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  turn: { flex: 1, justifyContent: "space-between" },
  you: { marginBottom: spacing.xs },
  next: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.lg,
  },
  nextText: { flexShrink: 1 },
});
