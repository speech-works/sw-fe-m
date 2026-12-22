import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, { ZoomIn, ZoomOut, useReducedMotion } from "react-native-reanimated";
import PressableScale from "../PressableScale";
import { Icon, Text, accentEdge, fonts, icons, radius, useTheme, type IconName } from "../../design-system";

type Tone = "quiet" | "on" | "start" | "end";

/** A round call button with no text under it. Its meaning is in the icon and the label for screen readers. */
export const RoundButton: React.FC<{
  icon: IconName;
  label: string;
  onPress: () => void;
  size: number;
  tone?: Tone;
  iconColor?: string;
  disabled?: boolean;
  /** For a button that stays pressed. */
  selected?: boolean;
  /** A small mark on the corner: ready, or something to do. */
  badge?: "ok" | "todo";
}> = ({ icon, label, onPress, size, tone = "quiet", iconColor, disabled = false, selected, badge }) => {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [fill, ink, edge] = {
    quiet: [colors.surface.control, colors.text.primary, null],
    on: [colors.accent.purple, colors.accentOn.purple, accentEdge(colors, "purple")],
    start: [colors.accent.success, colors.accentOn.success, accentEdge(colors, "success")],
    end: [colors.accent.danger, colors.accentOn.danger, accentEdge(colors, "danger")],
  }[tone] as [string, string, object | null];
  return (
    <Animated.View
      entering={reduced ? undefined : ZoomIn.springify().damping(12).stiffness(190).delay(80)}
      exiting={reduced ? undefined : ZoomOut.duration(120)}
    >
      <PressableScale
        onPress={onPress}
        disabled={disabled}
        haptic
        scaleTo={0.92}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled, selected }}
        style={[styles.round, { width: size, height: size, backgroundColor: fill }, edge]}
      >
        <Icon
          name={icon}
          size={Math.round(size * 0.4)}
          color={disabled ? colors.text.disabled : (iconColor ?? ink)}
        />
      </PressableScale>
      {badge ? (
        <View
          pointerEvents="none"
          style={[
            styles.badge,
            {
              backgroundColor: badge === "ok" ? colors.accent.success : colors.accent.danger,
              borderColor: colors.background.canvas,
            },
          ]}
        >
          {badge === "ok" ? (
            <Icon name={icons.check} size={12} color={colors.accentOn.success} />
          ) : (
            <Text variant="caption" color={colors.accentOn.danger} maxFontSizeMultiplier={1} style={styles.todo}>
              !
            </Text>
          )}
        </View>
      ) : null}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  round: { borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
  todo: { fontFamily: fonts.extrabold, lineHeight: 16 },
  badge: {
    position: "absolute",
    right: -3,
    top: -3,
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});
