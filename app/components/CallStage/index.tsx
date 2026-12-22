import React, { useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PressableScale from "../PressableScale";
import {
  duration,
  easing,
  Icon,
  IconButton,
  Text,
  TextLink,
  hitTarget,
  icons,
  radius,
  size,
  spacing,
  useTheme,
} from "../../design-system";
import type { AvatarManifest } from "../../types/avatar";
import type { StagePhase } from "./phase";
import { RoundButton } from "./RoundButton";
import { RING_BOX, RING_REACH, TurnRing } from "./TurnRing";

export interface StageLine {
  text: string;
  /** A second, quieter sentence under it. */
  more?: string;
  action?: { label: string; onPress: () => void };
}

interface Props {
  phase: StagePhase;
  name: string;
  caller: AvatarManifest | null;
  me: AvatarManifest;
  micLevel: SharedValue<number>;

  situation?: string;
  /** Left out when the situation is fixed (a program day). */
  onPickSituation?: () => void;
  /** Time left, once the call is on. */
  timeLeft: string | null;
  timeLow: boolean;
  line: StageLine;

  onBack?: () => void;
  /** Top right before the call. */
  topRight?: React.ReactNode;

  headsetReady: boolean;
  onHeadset: () => void;
  takeYourTime: boolean;
  onTakeYourTime: () => void;
  onStart: () => void;
  onHangUp: () => void;
  muted: boolean;
  onMute: () => void;
  onPassTurn: () => void;

  ideas: string[];
  ideasOpen: boolean;
  ideasNew: boolean;
  onIdeas: () => void;
}

const SIDE = 64;
const MAIN = 88;
/** Below this the two people are too small to read. */
const SMALLEST = 0.4;
const BARS = [0.55, 0.85, 1, 0.8, 0.5];

/** Moves only with the user's own voice. */
const VoiceBar: React.FC<{ share: number; level: SharedValue<number>; color: string }> = ({ share, level, color }) => {
  const grow = useAnimatedStyle(() => ({ height: 5 + 21 * share * level.value }));
  return <Animated.View style={[styles.bar, { backgroundColor: color }, grow]} />;
};

/**
 * THE CALLING SCREEN'S LOOK (founder picks V3 C, ring A, N1 to N4, 23 Dec 2026).
 *
 * Only draws. The call itself, its timers and its messages are CallingWidget's.
 * The other person is in the middle; the user's own picture sits on the ring
 * and grows when it is their turn.
 */
export const CallStage: React.FC<Props> = (p) => {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const before = p.phase === "ready";
  const live = !before && p.phase !== "dial";
  const mine = p.phase === "me";
  const scale = room.height ? Math.min(1.1, room.width / RING_REACH, room.height / RING_REACH) : 0;
  const showIdeas = live && p.ideasOpen && p.ideas.length > 0;

  // Open ideas never cover anyone: both people move up and get smaller to make
  // room. When a small phone has no room left for them, they step out.
  const [ideasHeight, setIdeasHeight] = useState(0);
  const taken = showIdeas ? ideasHeight : 0;
  const fit = Math.min(scale, Math.max(0, room.height - taken) / RING_REACH);
  const ringScale = useSharedValue(0);
  const ringUp = useSharedValue(0);
  const ringSeen = useSharedValue(1);
  useEffect(() => {
    if (!scale) return;
    const first = ringScale.value === 0;
    const go = (to: number) =>
      first || reduced ? to : withTiming(to, { duration: duration.sheetIn, easing: easing.inOut });
    ringScale.value = go(Math.max(fit, SMALLEST));
    ringUp.value = go(-taken / 2);
    ringSeen.value = go(fit < SMALLEST ? 0 : 1);
  }, [scale, fit, taken, reduced, ringScale, ringUp, ringSeen]);
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ringSeen.value,
    transform: [{ translateY: ringUp.value }, { scale: ringScale.value }],
  }));

  const fade = reduced ? {} : { entering: FadeIn.duration(200), exiting: FadeOut.duration(140) };

  const situation = (
    <View style={styles.situation}>
      <Text variant="title" color="secondary" numberOfLines={1} style={styles.shrink}>
        {p.situation}
      </Text>
      {before && p.onPickSituation ? (
        <Icon name={icons.chevronDown} size={size.iconInline} color={colors.text.secondary} />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top + (Platform.OS === "android" ? 12 : 10) }]}>
      <View style={styles.header}>
        <View style={styles.headerSide}>
          {before && p.onBack ? (
            <IconButton name="arrow-left" onPress={p.onBack} accessibilityLabel="Go back" />
          ) : null}
        </View>
        <View style={[styles.chip, { backgroundColor: colors.surface.control }]}>
          <Text variant="bodySm" numberOfLines={1} maxFontSizeMultiplier={1.3}>
            AI practice call
          </Text>
        </View>
        <View style={[styles.headerSide, styles.headerEnd]}>
          {before ? p.topRight : null}
          {live && p.ideas.length > 0 ? (
            <Animated.View {...fade}>
              <IconButton
                name={icons.tip}
                onPress={p.onIdeas}
                color={p.ideasOpen ? colors.text.accent : undefined}
                accessibilityLabel={p.ideasOpen ? "Hide ideas" : "Ideas for what to say"}
              />
              {p.ideasNew ? (
                <View
                  pointerEvents="none"
                  style={[
                    styles.newDot,
                    { backgroundColor: colors.text.accent, borderColor: colors.background.canvas },
                  ]}
                />
              ) : null}
            </Animated.View>
          ) : null}
        </View>
      </View>

      <View style={styles.who}>
        <Text variant="screenTitle" center numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
          {p.name}
        </Text>
        {live && p.timeLeft ? (
          <Text
            variant="title"
            color={p.timeLow ? colors.accentText.danger : "secondary"}
            style={styles.time}
            accessibilityLabel={`Time left: ${p.timeLeft}`}
          >
            {p.timeLeft}
          </Text>
        ) : p.situation || p.onPickSituation ? (
          before && p.onPickSituation ? (
            <PressableScale
              onPress={p.onPickSituation}
              hitSlop={{ top: spacing.sm, bottom: spacing.sm, left: spacing.lg, right: spacing.lg }}
              accessibilityRole="button"
              accessibilityLabel={`Situation: ${p.situation}`}
              accessibilityHint="Opens the list of situations"
            >
              {situation}
            </PressableScale>
          ) : (
            situation
          )
        ) : null}
      </View>

      <View
        style={styles.stage}
        onLayout={({ nativeEvent: { layout } }) => setRoom({ width: layout.width, height: layout.height })}
      >
        {scale > 0 ? (
          <Animated.View style={[styles.ring, ringStyle]}>
            <TurnRing phase={p.phase} micLevel={p.micLevel} caller={p.caller} me={p.me} />
          </Animated.View>
        ) : null}
        {showIdeas ? (
          <Animated.View
            style={styles.ideas}
            onLayout={({ nativeEvent: { layout } }) => setIdeasHeight(layout.height)}
            {...fade}
          >
            {p.ideas.map((idea) => (
              <View key={idea} style={[styles.idea, { backgroundColor: colors.surface.elevated, borderColor: colors.border.default }]}>
                <Text variant="body" center maxFontSizeMultiplier={1.3}>
                  {idea}
                </Text>
              </View>
            ))}
          </Animated.View>
        ) : null}
      </View>

      <View style={styles.lines} accessibilityLiveRegion="polite">
        <Animated.View
          key={p.line.text}
          style={styles.line}
          entering={reduced ? undefined : FadeInDown.springify().damping(16).stiffness(190).delay(120)}
          exiting={reduced ? undefined : FadeOutUp.duration(120)}
        >
          <View style={styles.said}>
            <Text variant={before ? "bodySm" : mine ? "h3" : "title"} color={before ? "secondary" : "primary"} center>
              {p.line.text}
            </Text>
            {mine && !p.muted ? (
              <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {BARS.map((share, i) => (
                  <VoiceBar key={i} share={share} level={p.micLevel} color={colors.accentText.purple} />
                ))}
              </View>
            ) : null}
          </View>
          {p.line.more ? (
            <Text variant="bodySm" color="secondary" center>
              {p.line.more}
            </Text>
          ) : null}
          {p.line.action ? <TextLink label={p.line.action.label} onPress={p.line.action.onPress} /> : null}
        </Animated.View>
      </View>

      <View style={[styles.buttons, !before && !p.takeYourTime && styles.pair]}>
        {before ? (
          <>
            <RoundButton
              key="time"
              size={SIDE}
              icon={icons.takeYourTime}
              tone={p.takeYourTime ? "on" : "quiet"}
              iconColor={p.takeYourTime ? undefined : colors.text.tertiary}
              selected={p.takeYourTime}
              label="Take your time. Silence won't end your turn"
              onPress={p.onTakeYourTime}
            />
            <RoundButton key="start" size={MAIN} icon={icons.call} tone="start" label="Start call" onPress={p.onStart} />
            <RoundButton
              key="phones"
              size={SIDE}
              icon={icons.headphones}
              badge={p.headsetReady ? "ok" : "todo"}
              label={p.headsetReady ? "Headphones connected. Check them" : "Headphones not connected. Check them"}
              onPress={p.onHeadset}
            />
          </>
        ) : (
          <>
            <RoundButton
              key={p.muted ? "muted" : "mic"}
              size={SIDE}
              icon={p.muted ? "mic-off" : "mic"}
              iconColor={p.muted ? colors.accentText.danger : undefined}
              selected={p.muted}
              disabled={!live}
              label={p.muted ? "Unmute" : "Mute"}
              onPress={p.onMute}
            />
            {/* In "take your time" only this ends the turn. Without it a pause does, so there is no button. */}
            {p.takeYourTime ? (
              <RoundButton
                key={mine ? "pass" : "pass-later"}
                size={MAIN}
                icon={icons.passTurn}
                tone={mine ? "on" : "quiet"}
                disabled={!mine}
                label="I'm done. Hand the turn back"
                onPress={p.onPassTurn}
              />
            ) : null}
            <RoundButton
              key="end"
              size={SIDE}
              icon={icons.hangUp}
              tone="end"
              label={live ? "End call" : "Cancel call"}
              onPress={p.onHangUp}
            />
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, paddingBottom: spacing["2xl"], overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", height: size.backBtn, paddingHorizontal: spacing.lg, zIndex: 2 },
  headerSide: { minWidth: 88, alignItems: "flex-start" },
  headerEnd: { alignItems: "flex-end" },
  chip: {
    flex: 1,
    height: 36,
    maxWidth: 160,
    marginHorizontal: "auto",
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  newDot: { position: "absolute", right: 0, top: 0, width: 14, height: 14, borderRadius: radius.full, borderWidth: 3 },
  who: { alignItems: "center", gap: spacing.xxs, paddingTop: spacing.lg, paddingHorizontal: spacing.xl, zIndex: 2 },
  situation: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 28 },
  shrink: { flexShrink: 1 },
  time: { fontVariant: ["tabular-nums"], lineHeight: 28 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", marginVertical: spacing.sm },
  ring: { margin: -RING_BOX },
  lines: { minHeight: 64, justifyContent: "center", paddingHorizontal: spacing["2xl"], zIndex: 2 },
  line: { alignItems: "center", gap: spacing.xxs },
  said: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md },
  bars: { height: 30, flexDirection: "row", alignItems: "center", gap: 4 },
  bar: { width: 4.5, borderRadius: radius.full },
  ideas: {
    position: "absolute",
    left: spacing.xl,
    right: spacing.xl,
    bottom: 0,
    alignItems: "center",
    gap: spacing.sm,
    zIndex: 3,
  },
  idea: {
    minHeight: hitTarget.min,
    justifyContent: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  buttons: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: MAIN,
    width: "76%",
    maxWidth: 340,
    alignSelf: "center",
    marginTop: spacing.md,
    zIndex: 2,
  },
  pair: { justifyContent: "center", gap: spacing["4xl"] },
});
