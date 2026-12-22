import React from "react";
import { StyleSheet, View } from "react-native";
import { borderWidth, radius, spacing, useTheme } from "../../../../design-system";

/** One dot per practice day. The words beside it say the same, so it is hidden from screen readers. */
export const WeekDots: React.FC<{ done: number; needed: number; size?: number }> = ({
  done,
  needed,
  size = spacing.md,
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: needed }, (_, i) => (
        <View
          key={i}
          style={{
            width: size,
            height: size,
            borderRadius: radius.full,
            borderWidth: borderWidth.hairline,
            borderColor: colors.border.strong,
            backgroundColor: i < done ? colors.action.primary : colors.surface.control,
          }}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
});
