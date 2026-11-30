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
import React, { createContext, useContext, useEffect } from "react";
import { StyleProp, View, ViewStyle, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { Text, spacing } from "../../design-system";
// Straight from motion, as PressableScale does: screens' tests mock the barrel without the motion tokens.
import { duration, easing } from "../../design-system/motion";
import { PROPS_H, PropsOnly } from "./PipMomentSpot";
import { useOnScreen } from "../../design-system/useOnScreen";

/**
 * False while the page holding this loader is not the one on screen: the off-screen half of a pager (Buddy's Waiting and
 * Discover sit side by side in one horizontal ScrollView, both mounted). The loader is then not mounted at all, so it
 * neither animates nor makes its sound behind the page being read (founder 2026-11-30: the goldfish's bubbles were heard
 * on Discover). It keeps its room, so nothing moves, and starts with its fade-in when its page comes back.
 */
export const PipWaitingVisible = createContext(true);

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
  // Off its page (a pager's hidden half) or off the screen in front (a tab behind, a screen under the top one): the
  // loader is not mounted, and fades in again when it comes back.
  const onScreen = useOnScreen();
  const visible = useContext(PipWaitingVisible) && onScreen;
  // A shared value, not an `entering` animation: PipWaiting also shows inside sheets, which are native Modals, and
  // layout animations there are unreliable on Android.
  const shown = useSharedValue(0);
  useEffect(() => {
    if (!visible) { shown.value = 0; return; }   // fades in again each time its page comes back
    shown.value = withDelay(START, withTiming(1, { duration: duration.reveal, easing: easing.out }));
  }, [shown, visible]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <View
      accessible
      accessibilityRole={loading ? "progressbar" : undefined}
      accessibilityLabel={[title, label].filter(Boolean).join(". ") || (loading ? "Loading" : undefined)}
      style={[{ alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.lg }, style]}
    >
      {visible ? (
        <Animated.View style={fade}>
          <PropsOnly moment="waiting-empty" variant={loading ? "loading" : which} size={size} loop loopSound={loading ? 2 : 3} delay={START} />
        </Animated.View>
      ) : (
        <View style={{ width: size, height: Math.round(size * PROPS_H) }} />
      )}
      {title ? <Text variant="h3" center>{title}</Text> : null}
      {label ? <Text variant={title ? "bodySm" : "body"} color="secondary" center style={title ? { marginTop: spacing.xs } : undefined}>{label}</Text> : null}
      {children ? <View style={{ marginTop: spacing.lg, alignItems: "center" }}>{children}</View> : null}
    </View>
  );
};

export default PipWaiting;
