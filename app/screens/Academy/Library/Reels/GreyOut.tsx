import React from "react";
import { Platform, StyleSheet } from "react-native";
import Animated, {
  SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { Gradient, useTheme, withAlpha } from "../../../../design-system";

const SOFT = 120;
/** Blend modes need Android 10. Without them this would be a black sheet. */
const CAN_BLEND = Platform.OS === "ios" || Number(Platform.Version) >= 29;

interface GreyOutProps {
  /** 1 while it is your turn. */
  on: SharedValue<number>;
  lit: SharedValue<number>;
  width: number;
  height: number;
}

/** The colour leaves the picture when it is your turn. Your voice pushes it back in from the left. */
export const GreyOut: React.FC<GreyOutProps> = ({ on, lit, width, height }) => {
  const page = useTheme().colors.background.canvas;
  const move = useAnimatedStyle(() => ({
    opacity: on.value,
    transform: [{ translateX: -SOFT + lit.value * (width + SOFT) }],
  }));
  if (!CAN_BLEND) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.sheet,
        { width: width + SOFT, height, mixBlendMode: "saturation" },
        move,
      ]}
    >
      <Gradient
        colors={[withAlpha(page, 0), page, page]}
        locations={[0, SOFT / (width + SOFT), 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  sheet: { position: "absolute", left: 0, top: 0 },
});
