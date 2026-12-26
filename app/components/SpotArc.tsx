import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import {
  Icon,
  type IconName,
  primaryEdge,
  radius,
  size,
  spring,
  useTheme,
  withAlpha,
} from "../design-system";

/** From the arc's own centre to the middle of a spot. */
export const ARC = 122;
export const SPOT = 40;

/** One spot. Those already done land one after another. */
const Spot: React.FC<{ n: number; done: boolean; icon: IconName; children: React.ReactNode }> = ({
  n,
  done,
  icon,
  children,
}) => {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const land = useSharedValue(done && !reduced ? 0 : 1);
  useEffect(() => {
    if (done && !reduced) land.value = withDelay(350 + n * 130, withSpring(1, spring.bouncy));
  }, [done, reduced, n, land]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: land.value }] }));
  return (
    <View style={styles.spot}>
      <View style={[styles.fill, { backgroundColor: withAlpha(colors.text.primary, 0.07) }]}>{children}</View>
      {done ? (
        <Animated.View style={[styles.fill, { backgroundColor: colors.action.primary }, primaryEdge(colors), pop]}>
          <Icon name={icon} size={size.icon} color={colors.action.onPrimary} />
        </Animated.View>
      ) : null}
    </View>
  );
};

/**
 * Spots in an arc over the thing they are about: the practice days over the
 * Weekly Call's phone, the practices left over the person's own avatar.
 */
export const SpotArc: React.FC<{
  count: number;
  done: number;
  /** On a spot that is done. */
  icon: IconName;
  /** On a spot that is not. */
  children: (index: number) => React.ReactNode;
}> = ({ count, done, icon, children }) => (
  <View style={styles.arc} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {Array.from({ length: count }, (_, i) => {
      const angle = Math.PI * (1 - i / (count - 1));
      return (
        <View
          key={i}
          style={{ position: "absolute", left: ARC + ARC * Math.cos(angle), top: ARC - ARC * Math.sin(angle) }}
        >
          <Spot n={i + 1} done={i < done} icon={icon}>
            {children(i)}
          </Spot>
        </View>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  arc: { width: 2 * ARC + SPOT, height: ARC + SPOT / 2 },
  spot: { width: SPOT, height: SPOT },
  fill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
});
