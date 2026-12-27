import React, { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PressableScale from "../PressableScale";
import {
  Icon,
  IconButton,
  Text,
  TextLink,
  duration,
  icons,
  radius,
  size,
  spacing,
  useTheme,
} from "../../design-system";
import type { AvatarManifest } from "../../types/avatar";
import { bigButton, type StagePhase } from "./phase";
import { RoundButton } from "./RoundButton";
import { TALK_SIZE, TalkButton } from "./TalkButton";
import { CATCH_AT, RING_BOX, RING_REACH, TurnRing } from "./TurnRing";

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
  /** Top right during the call: the charm they took with them. */
  charm?: React.ReactNode;
  /** Set once danger was heard in this call: opens the helpline again. */
  onSupport?: () => void;

  headsetReady: boolean;
  onHeadset: () => void;
  takeYourTime: boolean;
  onTakeYourTime: () => void;
  onStart: () => void;
  onHangUp: () => void;
  muted: boolean;
  onMute: () => void;
  /** Like onHelp: false when it could not be sent. */
  onPassTurn: () => boolean;

  /** The user has said something since the other person last spoke. */
  spoke: boolean;
  canHelp: boolean;
  /** Help was asked for and is on its way. */
  helping: boolean;
  onHelp: () => boolean;
}

const SIDE = 64;
const MAIN = TALK_SIZE;
/** Mute and end call, from the middle, when nothing is between them. The space left is a button wide. */
const NEAR = SIDE;
/** While they glide in, a tap meant for the middle must not end the call. */
const GLIDE_GUARD_MS = 450;

/** A side button that moves towards the middle. Its own part, so it is in place from its first frame. */
const Glide: React.FC<{ by: number; at: SharedValue<number>; children: React.ReactNode }> = ({ by, at, children }) => {
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: by * at.value }] }));
  return <Animated.View style={place}>{children}</Animated.View>;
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
  const [room, setRoom] = useState({ y: 0, width: 0, height: 0 });
  const [row, setRow] = useState({ y: 0, width: 0 });
  const [thrown, setThrown] = useState(false);
  const caught = useSharedValue(0);
  const before = p.phase === "ready";
  const live = !before && p.phase !== "dial";
  const mine = p.phase === "me";
  const scale = room.height ? Math.min(1.1, room.width / RING_REACH, room.height / RING_REACH) : 0;
  const big = bigButton({ mine, spoke: p.spoke, takeYourTime: p.takeYourTime, canHelp: p.canHelp });
  const flyBy = room.y + room.height / 2 + CATCH_AT * scale - (row.y + MAIN / 2);

  useEffect(() => {
    if (mine) setThrown(false);
  }, [mine]);

  // Mute and end call close the space when the big button goes, and make room when it comes.
  const together = useSharedValue(1);
  const closedAt = useRef(0);
  const hasBig = big !== null;
  useEffect(() => {
    if (!live) {
      together.value = 1; // they come in already side by side
      return;
    }
    if (!hasBig) closedAt.current = Date.now();
    const glide = withSpring(hasBig ? 0 : 1, { damping: 17, stiffness: 150, mass: 0.9 });
    together.value = reduced ? (hasBig ? 0 : 1) : hasBig ? glide : withDelay(110, glide);
  }, [live, hasBig, reduced, together]);
  const travel = Math.max(0, row.width / 2 - SIDE / 2 - NEAR);
  const hangUp = () => {
    if (live && Date.now() - closedAt.current < GLIDE_GUARD_MS) return;
    p.onHangUp();
  };

  const passTurn = () => {
    const sent = p.onPassTurn();
    if (sent && !reduced) setThrown(true);
    return sent;
  };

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
      <View style={[styles.header, live && p.onSupport ? styles.headerApart : null]}>
        <View style={styles.headerSide}>
          {before && p.onBack ? (
            <IconButton name="arrow-left" onPress={p.onBack} accessibilityLabel="Go back" />
          ) : null}
        </View>
        <View style={[styles.chip, { backgroundColor: colors.surface.controlOnPage }]}>
          <Text variant="bodySm" numberOfLines={1} maxFontSizeMultiplier={1.3}>
            AI practice call
          </Text>
        </View>
        <View style={[styles.headerSide, styles.headerEnd]}>
          {before ? (
            p.topRight
          ) : live && p.onSupport ? (
            <Animated.View entering={reduced ? undefined : FadeIn.duration(duration.reveal)}>
              <PressableScale
                onPress={p.onSupport}
                hitSlop={spacing.sm}
                accessibilityRole="button"
                accessibilityLabel="Support. Opens the helpline"
                style={[styles.support, { backgroundColor: colors.surface.controlOnPage }]}
              >
                <Icon name={icons.heart} size={size.iconXs} color={colors.text.primary} />
                <Text variant="caption" maxFontSizeMultiplier={1.3}>
                  Support
                </Text>
              </PressableScale>
            </Animated.View>
          ) : live ? (
            p.charm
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
        onLayout={({ nativeEvent: { layout } }) => setRoom({ y: layout.y, width: layout.width, height: layout.height })}
      >
        {scale > 0 ? (
          <View style={[styles.ring, { transform: [{ scale }] }]}>
            <TurnRing phase={p.phase} micLevel={p.micLevel} caller={p.caller} me={p.me} helping={p.helping} thrown={thrown} caught={caught} />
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
          <Text variant={before ? "bodySm" : mine ? "h3" : "title"} color={before ? "secondary" : "primary"} center>
            {p.line.text}
          </Text>
          {p.line.more ? (
            <Text variant="bodySm" color="secondary" center>
              {p.line.more}
            </Text>
          ) : null}
          {p.line.action ? <TextLink label={p.line.action.label} onPress={p.line.action.onPress} /> : null}
        </Animated.View>
      </View>

      <View
        style={styles.buttons}
        onLayout={({ nativeEvent: { layout } }) => setRow({ y: layout.y, width: layout.width })}
      >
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
            <Glide key="mute" by={travel} at={together}>
              <RoundButton
                key={p.muted ? "muted" : "mic"}
                size={SIDE}
                icon={p.muted ? "mic-off" : "mic"}
                iconColor={p.muted ? colors.accentText.danger : undefined}
                selected={p.muted}
                label={p.muted ? "Unmute" : "Mute"}
                onPress={p.onMute}
              />
            </Glide>
            <TalkButton
              key="talk"
              job={big}
              filled={p.spoke}
              level={p.micLevel}
              name={p.name}
              flyBy={flyBy}
              caught={caught}
              onHelp={p.onHelp}
              onPass={passTurn}
            />
            <Glide key="end" by={-travel} at={together}>
              <RoundButton
                size={SIDE}
                icon={icons.hangUp}
                tone="end"
                label={live ? "End call" : "Cancel call"}
                onPress={hangUp}
              />
            </Glide>
          </>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, paddingBottom: spacing["2xl"], overflow: "hidden" },
  header: { flexDirection: "row", alignItems: "center", height: size.backBtn, paddingHorizontal: spacing.lg, zIndex: 2 },
  headerApart: { gap: spacing.md },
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
  // The size of the "1 call" pill, which has this place before a call.
  support: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  who: { alignItems: "center", gap: spacing.xxs, paddingTop: spacing.lg, paddingHorizontal: spacing.xl, zIndex: 2 },
  situation: { flexDirection: "row", alignItems: "center", gap: spacing.xs, minHeight: 28 },
  shrink: { flexShrink: 1 },
  time: { fontVariant: ["tabular-nums"], lineHeight: 28 },
  stage: { flex: 1, alignItems: "center", justifyContent: "center", marginVertical: spacing.sm },
  ring: { margin: -RING_BOX },
  lines: { minHeight: 64, justifyContent: "center", paddingHorizontal: spacing["2xl"], zIndex: 2 },
  line: { alignItems: "center", gap: spacing.xxs },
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
});
