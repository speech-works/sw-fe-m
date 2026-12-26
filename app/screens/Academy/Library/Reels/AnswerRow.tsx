import React from "react";
import { Pressable, StyleSheet } from "react-native";
import {
  radius,
  spacing,
  Text,
  useTheme,
  withAlpha,
} from "../../../../design-system";
import { useTap } from "./useTap";

/** One answer. Yours gets a white outline: it is a choice, not a right answer. */
export const AnswerRow: React.FC<{
  label: string;
  /** Its place, when you put rows in order. */
  place?: number;
  chosen: boolean;
  onPress: () => void;
}> = ({ label, place, chosen, onPress }) => {
  const { colors } = useTheme();
  const tap = useTap(onPress);
  const white = colors.text.primary;
  return (
    <Pressable
      {...tap}
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={place ? `${label}, number ${place}` : label}
      style={[
        styles.row,
        {
          // A light tint, so the row takes the colour of the room around it.
          backgroundColor: withAlpha(white, 0.08),
          borderColor: withAlpha(white, chosen ? 1 : 0),
        },
      ]}
    >
      <Text variant="title" color="primary" style={styles.label}>
        {label}
      </Text>
      {place ? (
        <Text variant="title" color="primary">
          {place}
        </Text>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    borderRadius: radius.chip,
    borderWidth: 1.5,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    gap: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { flexShrink: 1 },
});
