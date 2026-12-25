import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, { SharedValue, useAnimatedStyle } from "react-native-reanimated";
import { fonts, Text, useTheme } from "../../../../design-system";

const ONE_WORD = 76;
const SENTENCE = 44;

interface LitWordProps {
  text: string;
  /** How loud you are now, 0 to 1. */
  level: SharedValue<number>;
  /** How much of it is lit, 0 to 1. */
  lit: SharedValue<number>;
  /** Reduced motion: the letters do not jump. */
  still: boolean;
}

/** One letter: white, and orange as far as your voice has reached. It jumps a little with the loudness. */
const Letter: React.FC<Omit<LitWordProps, "text"> & { char: string; index: number; count: number; size: number }> = ({
  char,
  index,
  count,
  size,
  level,
  lit,
  still,
}) => {
  const { colors } = useTheme();
  const jump = useAnimatedStyle(() => ({
    transform: [
      { translateY: still ? 0 : -level.value * size * 0.2 * (0.6 + 0.4 * Math.sin(index * 1.9 + level.value * 5)) },
    ],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, lit.value * count - index)) }));
  const type = { fontFamily: fonts.extrabold, fontSize: size, lineHeight: size * 1.2, letterSpacing: -size * 0.035 };
  return (
    <Animated.View style={jump}>
      <Text variant="screenTitle" color="primary" style={type} allowFontScaling={false}>
        {char}
      </Text>
      <Animated.View style={[StyleSheet.absoluteFill, glow]}>
        <Text variant="screenTitle" color={colors.action.primary} style={type} allowFontScaling={false}>
          {char}
        </Text>
      </Animated.View>
    </Animated.View>
  );
};

/** What you say, large, lit by your own voice. */
export const LitWord: React.FC<LitWordProps> = ({ text, ...voice }) => {
  const words = text.split(" ");
  const size = words.length > 1 ? SENTENCE : ONE_WORD;
  const count = words.join("").length;
  const starts = words.map((_, i) => words.slice(0, i).join("").length);
  return (
    <View accessible accessibilityLabel={`Your turn. Say: ${text}`} style={[styles.words, { columnGap: size * 0.26 }]}>
      {words.map((word, w) => (
        <View key={w} style={styles.word}>
          {[...word].map((char, c) => (
            <Letter key={c} char={char} index={starts[w] + c} count={count} size={size} {...voice} />
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  words: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  word: { flexDirection: "row" },
});
