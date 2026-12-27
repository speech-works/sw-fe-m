import React, { useCallback, useEffect, useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import PressableScale from "../../../components/PressableScale";
import { Text, hitTarget, spacing, spring, useMotion } from "../../../design-system";

interface SlotRollerProps<K extends string> {
  items: { key: K; label: string }[];
  activeKey: K;
  onSelect: (key: K) => void;
  /** Width of the screen: the open word stands in its middle. */
  width: number;
}

/** How large a word is while it is not the open one. */
const REST = 0.72;

const Word: React.FC<{ label: string; open: boolean }> = ({ label, open }) => {
  const { reduced } = useMotion();
  const scale = useSharedValue(open ? 1 : REST);
  useEffect(() => {
    const to = open ? 1 : REST;
    scale.value = reduced ? to : withSpring(to, spring.gentle);
  }, [open, reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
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
  const roller = useRef<ScrollView>(null);
  const measured = useRef<Record<string, number>>({});
  /** Scroll offset that puts each word in the middle, once all are measured. */
  const [middles, setMiddles] = useState<number[] | null>(null);
  const placed = useRef(false);
  /** down = a finger holds the line, rolling = it was let go and has not stopped yet. */
  const roll = useRef<"down" | "rolling" | null>(null);

  const measure = (key: string, middle: number) => {
    measured.current[key] = middle;
    if (items.every((i) => measured.current[i.key] !== undefined)) {
      setMiddles(items.map((i) => measured.current[i.key] - width / 2));
    }
  };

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
      const stop = middles.findIndex((m) => Math.abs(m - x) <= 2);
      if (stop < 0) return;
      roll.current = null;
      if (items[stop].key !== activeKey) onSelect(items[stop].key);
    },
    [middles, items, activeKey, onSelect],
  );

  return (
    <ScrollView
      ref={roller}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.line}
      contentContainerStyle={{ paddingHorizontal: width / 2 }}
      snapToOffsets={middles ?? undefined}
      decelerationRate="fast"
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
          onLayout={(e) => measure(i.key, e.nativeEvent.layout.x + e.nativeEvent.layout.width / 2)}
          style={styles.word}
          accessibilityRole="tab"
          accessibilityState={{ selected: i.key === activeKey }}
          accessibilityLabel={i.label}
        >
          <Word label={i.label} open={i.key === activeKey} />
        </PressableScale>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  line: { flexGrow: 0, flexShrink: 0 },
  word: { minHeight: hitTarget.min, justifyContent: "center", paddingHorizontal: spacing.sm },
});
