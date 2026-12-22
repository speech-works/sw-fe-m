import React, { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PressableScale from "../PressableScale";
import {
  Icon,
  IconButton,
  Text,
  TextLink,
  icons,
  radius,
  size,
  spacing,
  useTheme,
} from "../../design-system";
import type { AvatarManifest } from "../../types/avatar";
import { bigButton, type StagePhase } from "./phase";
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

  /** The user has said something since the other person last spoke. */
  spoke: boolean;
  canHelp: boolean;
  /** Help was asked for and is on its way. */
  helping: boolean;
  onHelp: () => void;
}

const SIDE = 64;
const MAIN = 88;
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
  const big = bigButton({ mine, spoke: p.spoke, takeYourTime: p.takeYourTime, canHelp: p.canHelp });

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
          <View style={[styles.ring, { transform: [{ scale }] }]}>
            <TurnRing phase={p.phase} micLevel={p.micLevel} caller={p.caller} me={p.me} helping={p.helping} />
          </View>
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

      <View style={[styles.buttons, !before && !big && styles.pair]}>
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
            {big ? (
              <RoundButton
                key={`${big.job}${big.on ? "" : "-later"}`}
                size={MAIN}
                icon={big.job === "help" ? icons.askForHelp : icons.passTurn}
                tone={big.on ? "on" : "quiet"}
                disabled={!big.on}
                label={big.job === "help" ? `Help me, ${p.name}` : "I'm done. Hand the turn back"}
                onPress={big.job === "help" ? p.onHelp : p.onPassTurn}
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
