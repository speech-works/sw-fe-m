import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  runOnJS,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
} from "react-native-reanimated";
import { haptics, space, spacing, Text } from "../../../../design-system";
import { AnswerRow } from "./AnswerRow";
import { LitWord, wordSize } from "./LitWord";
import { NextLine } from "./NextLine";

/** Quiet for this long: the sign to go on moves, even if your voice was not heard. */
const QUIET = 8000;

interface TurnProps {
  text: string;
  /** How to do it, in a few words. */
  cue?: string;
  /** Nothing to say aloud. */
  silent?: boolean;
  /** What you may have noticed. A tap on one goes on. */
  find?: string[];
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
  /** How far the page is lifted by the sign to swipe up. */
  page: SharedValue<number>;
}

/** Your turn: the words in a quiet space of their own. Only the line below, or a swipe, goes on. */
export const Turn: React.FC<TurnProps> = ({
  text,
  cue,
  silent = false,
  find,
  next,
  level,
  lit,
  still,
  width,
  height,
  onGoOn,
  page,
}) => {
  const [found, setFound] = useState<number | null>(null);
  useEffect(() => {
    haptics.medium();
  }, []);
  // The sign stays still while you speak, so nothing hurries you.
  const [go, setGo] = useState(false);
  const quiet = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heard = useCallback((through: boolean) => {
    if (quiet.current) clearTimeout(quiet.current);
    // Your voice again: the sign stops until you are through, or quiet.
    setGo(through);
    if (!through) quiet.current = setTimeout(() => setGo(true), QUIET);
  }, []);
  useAnimatedReaction(
    () => Math.floor(lit.value * 20),
    (now, before) => {
      if (now !== before) runOnJS(heard)(now >= 19);
    },
  );
  useEffect(
    () => () => {
      if (quiet.current) clearTimeout(quiet.current);
    },
    [],
  );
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
      {find ? (
        <Animated.View style={[styles.find, ready]}>
          {find.map((row, i) => (
            <AnswerRow
              key={row}
              label={row}
              chosen={found === i}
              onPress={() => {
                if (found !== null) return;
                setFound(i);
                onGoOn();
              }}
            />
          ))}
        </Animated.View>
      ) : (
        <Animated.View style={ready}>
          <NextLine
            text={next}
            moving={go}
            onPress={onGoOn}
            page={page}
            label={`Go on. Next: ${next}`}
          />
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  turn: { flex: 1, justifyContent: "space-between" },
  you: { marginBottom: spacing.xs },
  find: { gap: space.iconText, paddingBottom: spacing["3xl"] },
});
