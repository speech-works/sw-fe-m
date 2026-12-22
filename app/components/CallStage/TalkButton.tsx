import React, { useCallback, useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Defs, Path, RadialGradient, Stop } from "react-native-svg";
import PressableScale from "../PressableScale";
import { Icon, icons, radius, useOnScreen, useTheme } from "../../design-system";
import { ME_BLOB } from "./callerLooks";
import type { BigJob } from "./phase";
import { barsPath, wordsPath } from "./shapes";

export const TALK_SIZE = 88;
/** Room round the button for its soft edge and its nudge. */
const BOX = 176;
const MID = BOX / 2;

const SPEAKING = 0.06;
/** A long gap. Shorter would hurry somebody who is in the middle of a block. */
const NUDGE_AFTER_S = 2;
const FLY_MS = 620;
/** The picture just changed under the thumb: this tap was meant for the old one. */
const SWAP_GUARD_MS = 350;

const APath = Animated.createAnimatedComponent(Path);
type SV = SharedValue<number>;

/**
 * THE BIG BUTTON DURING A CALL (founder pick "Throw your voice", 23 Dec 2026).
 *
 * Until the user speaks it is the help bubble. When they speak it turns into
 * their words: a soft shape in their own colour that moves with their voice. A
 * tap throws it up to the other person. With no job it is not there at all.
 */
export const TalkButton: React.FC<{
  job: BigJob;
  /** They have said something, so there are words to hold. */
  filled: boolean;
  level: SV;
  name: string;
  /** How far up the other person is. Negative. */
  flyBy: number;
  /** Goes to 1 and back when the words arrive. */
  caught: SV;
  /** Both say false when the message could not be sent: then the button stays. */
  onHelp: () => boolean;
  onPass: () => boolean;
}> = ({ job, filled, level, name, flyBy, caught, onHelp, onPass }) => {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const onScreen = useOnScreen();

  const t = useSharedValue(0);
  const voice = useSharedValue(0);
  const show = useSharedValue(0);
  const words = useSharedValue(0);
  const held = useSharedValue(0);
  const fly = useSharedValue(0);
  const nudge = useSharedValue(0);
  const quiet = useSharedValue(0);
  const heard = useSharedValue(0);

  const was = useRef<BigJob>(null);
  const flying = useRef(false);
  const swappedAt = useRef(0);
  /** One tap for each job, however fast the thumb is. */
  const used = useRef(false);

  const isWords = job === "pass";
  const frames = useFrameCallback((frame) => {
    const dt = Math.min(0.05, (frame.timeSincePreviousFrame ?? 16) / 1000);
    if (!reduced) t.value += dt;
    voice.value += (level.value - voice.value) * Math.min(1, dt * (level.value > voice.value ? 26 : 11));
    if (level.value > SPEAKING) {
      heard.value = 1;
      quiet.value = 0;
      return;
    }
    const before = quiet.value;
    quiet.value += dt;
    if (heard.value === 1 && before <= NUDGE_AFTER_S && quiet.value > NUDGE_AFTER_S) {
      heard.value = 0;
      if (!reduced) {
        nudge.value = 0;
        nudge.value = withSequence(
          withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 0 }),
        );
      }
    }
  }, false);
  const running = onScreen && isWords;
  useEffect(() => {
    frames.setActive(running);
    return () => frames.setActive(false);
  }, [running, frames]);

  useEffect(() => {
    held.value = withTiming(filled ? 1 : 0, { duration: 260 });
  }, [filled, held]);

  const land = useCallback(() => {
    flying.current = false;
    show.value = 0;
    fly.value = 0;
  }, [show, fly]);

  useEffect(() => {
    const from = was.current;
    was.current = job;
    used.current = false;
    if (!job) {
      cancelAnimation(nudge);
      nudge.value = 0;
      if (!flying.current) show.value = withTiming(0, { duration: reduced ? 0 : 140 });
      return;
    }
    if (flying.current) {
      flying.current = false;
      cancelAnimation(fly);
      show.value = 0;
    }
    fly.value = 0;
    quiet.value = 0;
    if (!from) voice.value = 0;
    const next = job === "pass" ? 1 : 0;
    if (from && !reduced) {
      swappedAt.current = Date.now();
      words.value = withSpring(next, { damping: 15, stiffness: 160 });
    } else {
      words.value = next;
    }
    // Mute and end call make room first.
    const pop = withSpring(1, { damping: 13, stiffness: 190 });
    show.value = reduced ? 1 : from ? pop : withDelay(110, pop);
    // Only a new job moves things. The rest are stable refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  const press = () => {
    if (!job || used.current || Date.now() - swappedAt.current < SWAP_GUARD_MS) return;
    used.current = job === "help" ? onHelp() : onPass();
    if (job === "help" || !used.current || reduced) return;
    flying.current = true;
    cancelAnimation(nudge);
    nudge.value = 0;
    // It dips a little first, like a throw.
    fly.value = withTiming(1, { duration: FLY_MS, easing: Easing.bezier(0.5, -0.22, 0.35, 1) }, (done) => {
      if (done) runOnJS(land)();
    });
    caught.value = withDelay(
      FLY_MS - 110,
      withSequence(withTiming(1, { duration: 110 }), withSpring(0, { damping: 8, stiffness: 130 })),
    );
  };

  const place = useAnimatedStyle(() => {
    const f = fly.value;
    const up = Math.sin(Math.max(0, f) * Math.PI);
    return {
      opacity: show.value < 0.02 ? 0 : f > 0.84 ? (1 - f) / 0.16 : 1,
      transform: [
        { translateX: -30 * up },
        { translateY: flyBy * f - 7 * Math.sin(nudge.value * Math.PI) },
        { scaleX: show.value * (1 - 0.66 * f) * (1 - 0.12 * up) },
        { scaleY: show.value * (1 - 0.66 * f) * (1 + 0.16 * up) },
      ],
    };
  });
  const r = () => {
    "worklet";
    return TALK_SIZE / 2 - 3 * words.value;
  };
  const helpShape = useAnimatedProps(() => ({
    d: wordsPath(MID, r(), words.value, t.value, voice.value),
    opacity: words.value > 0.98 ? 0 : 1,
  }));
  const wordsShape = useAnimatedProps(() => ({
    d: wordsPath(MID, r(), words.value, t.value, voice.value),
    opacity: Math.min(1, Math.max(0, words.value)),
  }));
  const halo = useAnimatedProps(() => ({
    d: wordsPath(MID, r() + nudge.value * 26, words.value, t.value, voice.value),
    opacity: nudge.value > 0 ? 0.42 * (1 - nudge.value) : 0,
  }));
  const bars = useAnimatedProps(() => ({
    d: barsPath(MID, t.value, voice.value, held.value),
    opacity: Math.min(1, Math.max(0, words.value * 1.6 - 0.6)),
  }));
  const bubble = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - words.value * 1.8),
    transform: [{ scale: 1 - 0.4 * Math.min(1, Math.max(0, words.value)) }],
  }));

  return (
    <View
      style={styles.slot}
      pointerEvents={job ? "box-none" : "none"}
      accessibilityElementsHidden={!job}
      importantForAccessibility={job ? "auto" : "no-hide-descendants"}
    >
      <Animated.View style={place}>
        <PressableScale
          onPress={press}
          disabled={!job}
          haptic
          scaleTo={0.9}
          accessibilityRole="button"
          accessibilityLabel={isWords ? "I'm done. Hand the turn back" : `Help me, ${name}`}
          style={styles.button}
        >
          <Svg width={BOX} height={BOX} style={styles.art} pointerEvents="none">
            <Defs>
              <RadialGradient id="talkWords" cx="38%" cy="22%" r="85%">
                <Stop offset="0" stopColor={ME_BLOB.from} />
                <Stop offset="1" stopColor={ME_BLOB.to} />
              </RadialGradient>
            </Defs>
            <APath animatedProps={halo} fill={colors.accent.info} />
            <APath animatedProps={helpShape} fill={colors.accent.purple} stroke={colors.accentEdge.purple} />
            <APath animatedProps={wordsShape} fill="url(#talkWords)" stroke={colors.accentEdge.info} />
            <APath
              animatedProps={bars}
              stroke={colors.accentOn.info}
              strokeWidth={5}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
          <Animated.View style={bubble}>
            <Icon name={icons.askForHelp} size={Math.round(TALK_SIZE * 0.4)} color={colors.accentOn.purple} />
          </Animated.View>
        </PressableScale>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  slot: { width: TALK_SIZE, height: TALK_SIZE },
  button: {
    width: TALK_SIZE,
    height: TALK_SIZE,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  art: { position: "absolute", left: (TALK_SIZE - BOX) / 2, top: (TALK_SIZE - BOX) / 2 },
});
