/**
 * Pip while the person waits (P23): the sand timer where a spinner was, the goldfish or the snail on an empty list.
 * The screen keeps its own words: `label` is "Loading ..." or the list's own empty line.
 *
 *   <PipWaiting kind="loading" label="Loading programs…" />
 *   <PipWaiting kind="empty" which="goldfish" title="No one's blocked" label="People you block show up here." />
 *
 * No Pip on any of them: the sand timer, the goldfish and the snail stand alone (loading: founder 2026-11-28; the empty
 * lists: founder 2026-11-30, "all loaders can work without mascot"). The band is about a third of the screen's width.
 *
 * ENDLESS. Every loader loops for as long as it is on screen and never blinks out between loops: the effects join up
 * with themselves (samples-b2b.ts) and the stage holds its last frame until the next loop starts (PipStage holdLast).
 * The one fade is the whole loader fading in once, when it first appears. The sounds stop after two loops (loading) or
 * three (an empty list); the picture does not.
 * Reduced motion: no particles (PipStage); the fade-in still runs, as opacity is not motion.
 */
import React, { useEffect } from "react";
import { StyleProp, View, ViewStyle, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Text, spacing } from "../../design-system";
// Straight from motion, as PressableScale does: screens' tests mock the barrel without the motion tokens.
import { duration, easing } from "../../design-system/motion";
import { PropsOnly } from "./PipMomentSpot";

/** When the first loop starts (PipMomentSpot's delay), so the fade-in covers the moment the props first draw. */
const START = 200;

export interface PipWaitingProps {
  kind: "loading" | "empty";
  /** Goldfish or snail, for kind "empty". */
  which?: "goldfish" | "snail";
  /** The empty list's own headline (kind "empty"). */
  title?: string;
  /** The screen's own words: "Loading ..." or the empty list's line. */
  label?: string;
  /** An action under the words (e.g. a Chip that leads somewhere). */
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const PipWaiting: React.FC<PipWaitingProps> = ({ kind, which = "goldfish", title, label, children, style }) => {
  const { width } = useWindowDimensions();
  const size = Math.round(Math.min(width * 0.34, 170));
  const loading = kind === "loading";
  // A shared value, not an `entering` animation: PipWaiting also shows inside sheets, which are native Modals, and
  // layout animations there are unreliable on Android.
  const shown = useSharedValue(0);
  useEffect(() => { shown.value = withDelay(START, withTiming(1, { duration: duration.reveal, easing: easing.out })); }, [shown]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <View
      accessible
      accessibilityRole={loading ? "progressbar" : undefined}
      accessibilityLabel={[title, label].filter(Boolean).join(". ") || (loading ? "Loading" : undefined)}
      style={[{ alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg }, style]}
    >
      <Animated.View style={fade}>
        <PropsOnly moment="waiting-empty" variant={loading ? "loading" : which} size={size} loop loopSound={loading ? 2 : 3} delay={START} />
      </Animated.View>
      {title ? <Text variant="h3" center>{title}</Text> : null}
      {label ? <Text variant={title ? "bodySm" : "body"} color="secondary" center style={title ? { marginTop: spacing.xs } : undefined}>{label}</Text> : null}
      {children ? <View style={{ marginTop: spacing.lg, alignItems: "center" }}>{children}</View> : null}
    </View>
  );
};

export default PipWaiting;
