import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  Icon,
  icons,
  radius,
  size,
  space,
  spacing,
  Text,
  useTheme,
  withAlpha,
} from "../../../../design-system";
import { Ask } from "./cuts";

/** A guess before the answer is told. The right row turns orange whichever one you tap. */
export const Question: React.FC<{
  ask: Ask;
  picked: number | null;
  onPick: (i: number) => void;
}> = ({ ask, picked, onPick }) => {
  const { colors } = useTheme();
  const white = colors.text.primary;
  return (
    <View style={styles.rows}>
      <Text
        variant="h1"
        color="primary"
        accessibilityRole="header"
        style={styles.question}
      >
        {ask.q}
      </Text>
      {ask.rows.map((row, i) => {
        const right = picked !== null && i === (ask.right ?? picked);
        return (
          <Pressable
            key={row}
            onPress={() => onPick(i)}
            accessibilityRole="button"
            accessibilityState={{ selected: right }}
            accessibilityLabel={row}
            style={[
              styles.row,
              {
                backgroundColor: right
                  ? colors.action.primary
                  : colors.surface.elevated,
                borderColor:
                  picked === i && !right ? white : withAlpha(white, 0),
              },
            ]}
          >
            <Text
              variant="title"
              color={right ? colors.action.onPrimary : white}
              style={styles.label}
            >
              {row}
            </Text>
            {right ? (
              <Icon
                name={icons.check}
                size={size.icon}
                color={colors.action.onPrimary}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  rows: { gap: space.iconText },
  question: { marginBottom: spacing.xs },
  row: {
    minHeight: 60,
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
