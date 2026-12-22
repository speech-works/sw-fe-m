import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import {
  size,
  AnimatedModal,
  Button,
  Icon,
  icons,
  radius,
  spacing,
  spring,
  Text,
  useMotion,
  useTheme,
  haptics,
  duration,
} from "../../../../../design-system";

interface LevelUpTakeoverProps {
  visible: boolean;
  newLevel: number;
  /**
   * The single exit path — backdrop tap and the CTA both route through it.
   * Deliberately the Phase-5 seam: reward-grant chaining hooks here.
   */
  onClose: () => void;
}

/**
 * The level-up celebration — the one moment a level is announced in-app.
 * Same content grammar as BreakthroughModal (icon disc + eyebrow + h2 + body +
 * full-width CTA), riding the DS AnimatedModal with `exclusive` so it defers
 * while any other native modal (e.g. the Reminder sheet) is up — never two
 * live native Modals. No faces here (one-face rule).
 *
 * Levels open no wardrobe now: every avatar kit piece is free to wear (the old
 * travel gear and level rewards are gone with the old part set, founder
 * 2026-11-27), so there is no reward block and no "Try it on".
 *
 * EVERY LEVEL GETS THE SAME CELEBRATION (founder 2026-12): the disc pop, the card
 * springs and the haptics. There is no louder tier for some levels.
 */
export const LevelUpTakeover: React.FC<LevelUpTakeoverProps> = ({
  visible,
  newLevel,
  onClose,
}) => {
  const { colors } = useTheme();
  const { reduced } = useMotion();

  /*
   * BOTH EFFECTS BELOW ARE GATED ON `visible`, NOT ON MOUNT.
   *
   * This component is rendered by DonePractice from the moment that screen
   * appears, roughly 900 ms before the takeover is armed. AnimatedModal only
   * mounts its CHILDREN when it presents, so the reveal's own animations time
   * themselves correctly; these two live out here in the parent and would
   * otherwise fire on the success screen, buzzing the phone before anything
   * happened and finishing the disc's pop while it was still off screen.
   */
  useEffect(() => {
    if (visible) haptics.success();
  }, [visible]);

  const pop = useSharedValue(0);
  useEffect(() => {
    if (!visible) {
      pop.value = 0;
      return;
    }
    // Lands just after the modal's own spring opens, so the disc reads as
    // arriving IN the card rather than being part of its background.
    if (reduced) {
      pop.value = withDelay(120, withTiming(1, { duration: duration.base }));
      return;
    }
    pop.value = withDelay(120, withSpring(1, spring.bouncy));
    return () => cancelAnimation(pop);
  }, [pop, reduced, visible]);

  const discStyle = useAnimatedStyle(() => {
    // Identity transform, not an omitted key: an omitted transform key can leave
    // the last animated value applied on Android.
    if (reduced) return { opacity: pop.value, transform: [{ scale: 1 }] };
    return {
      opacity: Math.min(1, pop.value * 1.6),
      // Never from scale(0); 0.7 is small enough to read as a pop.
      transform: [{ scale: 0.7 + pop.value * 0.3 }],
    };
  });

  return (
    <AnimatedModal
      visible={visible}
      onClose={onClose}
      maxWidth={380}
      exclusive
    >
      <View style={styles.content}>
        <Animated.View
          style={[styles.iconDisc, { backgroundColor: colors.action.primary }, discStyle]}
        >
          <Icon name={icons.levelUp} size={size.iconLg} color={colors.action.onPrimary} />
        </Animated.View>

        <Text variant="label" color="secondary" center>
          Your character grew
        </Text>
        <Text variant="h2" color="primary" center>
          Level {newLevel}
        </Text>

        <Text variant="body" color="secondary" center style={styles.message}>
          Every practice makes you stronger.
        </Text>

        <View style={styles.actions}>
          <Button label="Keep going" onPress={onClose} />
        </View>
      </View>
    </AnimatedModal>
  );
};

const styles = StyleSheet.create({
  // Centred, gap-driven stack — the shared dark-modal content grammar.
  content: {
    alignItems: "center",
    gap: spacing.md,
  },
  iconDisc: {
    width: 64,
    height: 64,
    borderRadius: radius.input,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  message: {
    lineHeight: 22,
  },
  actions: {
    width: "100%",
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
});
