import React, { useCallback, useEffect, useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, StyleSheet } from "react-native";
import Animated, { SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import PressableScale from "../../../components/PressableScale";
import { Text, hitTarget, space, spacing, spring, useMotion } from "../../../design-system";

interface SlotRollerProps<K extends string> {
  items: { key: K; label: string }[];
  activeKey: K;
  onSelect: (key: K) => void;
  /** Width of the screen: the open word stands in its middle. */
  width: number;
}

/** How large a word is while it is not the open one. */
const REST = 0.72;

interface WordProps {
  label: string;
  open: boolean;
  /** How far the line has rolled, and the width it shows. */
  rolled: SharedValue<number>;
  width: number;
  /** Where the word lies on the line. */
  box?: { x: number; w: number };
}

const Word: React.FC<WordProps> = ({ label, open, rolled, width, box }) => {
  const { reduced } = useMotion();
  const scale = useSharedValue(open ? 1 : REST);
  useEffect(() => {
    const to = open ? 1 : REST;
    scale.value = reduced ? to : withSpring(to, spring.gentle);
  }, [open, reduced, scale]);
  const style = useAnimatedStyle(() => {
    const transform = [{ scale: scale.value }];
    if (!box) return { opacity: 0, transform };
    // A word is whole or away, never cut: inside the page margin it fades to nothing.
    const middle = box.x + box.w / 2 - rolled.value;
    const half = (box.w / 2 - spacing.sm) * scale.value;
    const room = Math.min(middle - half, width - middle - half);
    return { opacity: Math.max(0, Math.min(1, (room * 2) / space.screenX - 1)), transform };
  }, [box, width]);
  return (
    <Animated.View style={style}>
      <Text variant="h2" color={open ? "primary" : "tertiary"} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </Animated.View>
  );
};

/**
 * The slot names on one line, the open one large and in the middle. Tap a word,
 * or roll the line: the word that stops in the middle opens.
 */
export function SlotRoller<K extends string>({ items, activeKey, onSelect, width }: SlotRollerProps<K>) {
  const { reduced } = useMotion();
  const roller = useRef<Animated.ScrollView>(null);
  const measured = useRef<Record<string, { x: number; w: number }>>({});
  const rolled = useSharedValue(0);
  /** Scroll offset that puts each word in the middle, once all are measured. */
  const [middles, setMiddles] = useState<number[] | null>(null);
  const placed = useRef(false);
  /** down = a finger holds the line, rolling = it was let go and has not stopped yet. */
  const roll = useRef<"down" | "rolling" | null>(null);

  const measure = (key: string, x: number, w: number) => {
    measured.current[key] = { x, w };
    if (items.every((i) => measured.current[i.key] !== undefined)) {
      setMiddles(items.map((i) => measured.current[i.key].x + measured.current[i.key].w / 2 - width / 2));
    }
  };

  const onScroll = useAnimatedScrollHandler((e) => {
    rolled.value = e.contentOffset.x;
  });

  const index = items.findIndex((i) => i.key === activeKey);
  useEffect(() => {
    if (!middles || index < 0) return;
    roller.current?.scrollTo({ x: middles[index], animated: placed.current && !reduced });
    placed.current = true;
  }, [index, middles, reduced]);

  // Only a roll by hand picks a word, once the line stands still on one. The
  // scroll that follows a tap also ends here, sometimes under a new finger.
  const settle = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (roll.current !== "rolling" || !middles) return;
      const x = e.nativeEvent.contentOffset.x;
      // The line can also stop past the first or last word: that word it is.
      const last = middles.length - 1;
      const stop = x <= middles[0] ? 0 : x >= middles[last] ? last : middles.findIndex((m) => Math.abs(m - x) <= 2);
      if (stop < 0) return;
      roll.current = null;
      if (items[stop].key !== activeKey) onSelect(items[stop].key);
      else if (Math.abs(middles[stop] - x) > 2) roller.current?.scrollTo({ x: middles[stop], animated: !reduced });
    },
    [middles, items, activeKey, onSelect, reduced],
  );

  return (
    <Animated.ScrollView
      ref={roller}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.line}
      contentContainerStyle={{ paddingHorizontal: width / 2 }}
      snapToOffsets={middles ?? undefined}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScroll={onScroll}
      onScrollBeginDrag={() => {
        roll.current = "down";
      }}
      onScrollEndDrag={(e) => {
        roll.current = "rolling";
        settle(e);
      }}
      onMomentumScrollEnd={settle}
      accessibilityRole="tablist"
      accessibilityLabel="Avatar parts"
    >
      {items.map((i) => (
        <PressableScale
          key={i.key}
          onPress={() => {
            roll.current = null;
            onSelect(i.key);
          }}
          onLayout={(e) => measure(i.key, e.nativeEvent.layout.x, e.nativeEvent.layout.width)}
          style={styles.word}
          accessibilityRole="tab"
          accessibilityState={{ selected: i.key === activeKey }}
          accessibilityLabel={i.label}
        >
          <Word label={i.label} open={i.key === activeKey} rolled={rolled} width={width} box={middles ? measured.current[i.key] : undefined} />
        </PressableScale>
      ))}
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  line: { flexGrow: 0, flexShrink: 0 },
  word: { minHeight: hitTarget.min, justifyContent: "center", paddingHorizontal: spacing.sm },
});
