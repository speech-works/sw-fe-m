import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import PressableScale from "../../../components/PressableScale";
import { useTheme, spacing, radius, borderWidth } from "../../../design-system";

interface SwatchGridProps {
  swatches: { label: string; hex: string }[];
  selectedHex: string;
  onSelect: (hex: string) => void;
  /** Room at the ends of the line. */
  rowInset: number;
}

/**
 * One line of color swatches (skin / hair / collar / backdrop) that scrolls sideways. The swatch IS its color —
 * hexes here are catalog data flowing into the avatar manifest, not UI theme,
 * which is why they don't come from tokens.
 */
export const SwatchGrid: React.FC<SwatchGridProps> = ({
  swatches,
  selectedHex,
  onSelect,
  rowInset,
}) => {
  const { colors } = useTheme();
  const items = swatches.map((s) => {
    const selected = s.hex === selectedHex;
    return (
      <PressableScale
        key={s.hex}
        onPress={() => onSelect(s.hex)}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={s.label}
        style={[
          styles.swatchHit,
          selected && {
            borderColor: colors.action.primary,
            borderWidth: borderWidth.thick,
          },
        ]}
      >
        <View
          style={[
            styles.swatch,
            { backgroundColor: s.hex, borderColor: colors.border.strong },
          ]}
        />
      </PressableScale>
    );
  });

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.line}
      contentContainerStyle={[styles.lineBody, { paddingHorizontal: rowInset }]}
    >
      {items}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  line: { flexGrow: 0, flexShrink: 0 },
  lineBody: { gap: spacing.sm },
  // 44pt hit target; the visible swatch sits inside so the selection ring has
  // room without shifting the layout.
  swatchHit: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: borderWidth.thick,
    borderColor: "transparent",
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
