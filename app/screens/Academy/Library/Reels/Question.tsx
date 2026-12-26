import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import {
  duration,
  haptics,
  space,
  spacing,
  Text,
} from "../../../../design-system";
import { AnswerRow } from "./AnswerRow";
import { Ask } from "./cuts";

interface QuestionProps {
  ask: Ask;
  picked: number | null;
  onPick: (i: number) => void;
  /** The first row once all have a place, and null while one is missing. */
  onOrder: (first: number | null) => void;
  /** Reduced motion. */
  still: boolean;
}

/** A question on the quiet space under the picture. Nothing is marked right or wrong. */
export const Question: React.FC<QuestionProps> = ({
  ask,
  picked,
  onPick,
  onOrder,
  still,
}) => {
  const [order, setOrder] = useState<number[]>([]);
  const all = ask.rows.map((_, i) => i);
  const rows = ask.order
    ? [...order, ...all.filter((i) => !order.includes(i))]
    : all;

  const tap = (i: number) => {
    if (picked !== null) return;
    if (!ask.order) {
      onPick(i);
      return;
    }
    haptics.selection();
    if (order.includes(i)) {
      // Tapped again it leaves its place, and the others move up.
      setOrder(order.filter((o) => o !== i));
      onOrder(null);
      return;
    }
    const now = [...order, i];
    const left = all.filter((o) => !now.includes(o));
    // Only one is left, so its place is clear.
    const full = left.length === 1 ? [...now, ...left] : now;
    setOrder(full);
    onOrder(full.length === all.length ? full[0] : null);
  };

  return (
    <View style={styles.rows}>
      {ask.line ? (
        <Text variant="body" color="primary">
          {ask.line}
        </Text>
      ) : null}
      <Text
        variant="h1"
        color="primary"
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
        style={styles.question}
      >
        {(picked !== null && ask.replies?.[picked]) || ask.q}
      </Text>
      {rows.map((i) => (
        <Animated.View
          key={ask.rows[i]}
          layout={
            ask.order && !still
              ? LinearTransition.duration(duration.reveal)
              : undefined
          }
        >
          <AnswerRow
            label={ask.rows[i]}
            place={order.includes(i) ? order.indexOf(i) + 1 : undefined}
            chosen={ask.order ? order.includes(i) : picked === i}
            onPress={() => tap(i)}
          />
        </Animated.View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  rows: { gap: space.iconText },
  question: { marginBottom: spacing.xs },
});
