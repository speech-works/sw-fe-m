import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { fonts, Text } from "../../../../design-system";

const SHORT = 116;
const LONG = 44;
const LONGEST = 34;
/** An extra bold letter is about this wide, in parts of its size. */
const LETTER = 0.66;

/** As big as the words fit: one word on one line, a sentence on two or three. */
export function wordSize(text: string, width: number, height: number) {
  const longest = Math.max(...text.split(" ").map((w) => w.length));
  const fits = width / (longest * LETTER);
  const wanted = text.includes(" ")
    ? text.length > 40
      ? LONGEST
      : text.length > 24
        ? LONG
        : LONG * 1.25
    : SHORT;
  return Math.round(
    Math.min(wanted, fits, height * (text.includes(" ") ? 0.056 : 0.14)),
  );
}

interface LitWordProps {
  text: string;
  /** Something to do, not to say. */
  silent?: boolean;
  size: number;
  /** How loud you are now, 0 to 1. */
  level: SharedValue<number>;
  /** How far your voice has come, 0 to 1. */
  lit: SharedValue<number>;
  /** Reduced motion: the letters do not move. */
  still: boolean;
}

/** One letter: thin while it waits, bold when your voice has reached it. */
const Letter: React.FC<
  Omit<LitWordProps, "text" | "silent"> & {
    char: string;
    index: number;
    count: number;
  }
> = ({ char, index, count, size, level, lit, still }) => {
  const lift = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: still
          ? 0
          : -level.value * size * 0.07 * (0.6 + 0.4 * Math.sin(index * 1.9)),
      },
    ],
  }));
  const bold = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, lit.value * count - index)),
  }));
  const thin = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, Math.min(1, lit.value * count - index)),
  }));
  const type = {
    fontSize: size,
    lineHeight: size * 1.16,
    letterSpacing: -size * 0.035,
  };
  return (
    <Animated.View style={lift}>
      <Animated.View style={bold}>
        <Text
          variant="screenTitle"
          color="primary"
          style={[type, { fontFamily: fonts.extrabold }]}
          allowFontScaling={false}
        >
          {char}
        </Text>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, thin]}>
        <Text
          variant="screenTitle"
          color="primary"
          center
          style={[type, { fontFamily: fonts.light }]}
          allowFontScaling={false}
        >
          {char}
        </Text>
      </Animated.View>
    </Animated.View>
  );
};

/** What you say. Your voice makes it strong. */
export const LitWord: React.FC<LitWordProps> = ({
  text,
  silent = false,
  ...voice
}) => {
  const words = text.split(" ");
  const count = words.join("").length;
  const starts = words.map((_, i) => words.slice(0, i).join("").length);
  return (
    <View
      accessible
      accessibilityLabel={silent ? `Now you. ${text}` : `Now you. Say: ${text}`}
      style={[styles.words, { columnGap: voice.size * 0.25 }]}
    >
      {words.map((word, w) => (
        <View key={w} style={styles.word}>
          {[...word].map((char, c) => (
            <Letter
              key={c}
              char={char}
              index={starts[w] + c}
              count={count}
              {...voice}
            />
          ))}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  words: { flexDirection: "row", flexWrap: "wrap" },
  word: { flexDirection: "row" },
});
