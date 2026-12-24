import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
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
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from "react-native-svg";
import { SoftGlow } from "../SoftGlow";
import { haptics, useOnScreen, useTheme } from "../../design-system";
import type { AvatarManifest } from "../../types/avatar";
import { CALLER_BACKDROP, CALLER_BLOB, ME_BLOB } from "./callerLooks";
import { CallPerson, type PersonMood } from "./CallPerson";
import type { StagePhase } from "./phase";
import { blobPath, closed } from "./shapes";

/** Everything is drawn on this square; the screen scales it to the room it has. */
export const RING_BOX = 410;
/** The circle the drawing needs clear: the outer layer with the user's picture. Ringing waves may pass it. */
export const RING_REACH = 296;
/** Where thrown words land: low on the layers, never on the face. */
export const CATCH_AT = 92;

const MID = RING_BOX / 2;
const CALLER = 188;
const ME = 76;
const INNER = 114;
const OUTER = 135;
const HOME = Math.PI / 4; // my picture's place on the ring: lower right
const TOP = -Math.PI * 0.62; // where it rolls in from
const ME_SMALL = 0.72;
const POINTS = 72;
const STREAK = 24;
const GLOW = 640;
/** How curvy the layers are at rest. */
const SOFT = 1.7;

/** The microphone level that counts as speaking, and how long a gap still belongs to it. */
const SPEAKING = 0.06;
const GAP_S = 0.25;
/** A nod answers real words, not a cough. */
const NOD_AFTER_S = 0.55;
/** Silence this long turns the listener's face warm. The turn stays with the user. */
const HUSH_S = 1;

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);
type SV = SharedValue<number>;

/** Speech-like movement for the caller. Their voice is a stream with no level to read. */
const speech = (t: number) => {
  "worklet";
  const v = 0.42 + 0.34 * Math.sin(t * 6.3) + 0.22 * Math.sin(t * 10.7 + 1.3) + 0.2 * Math.sin(t * 2.1 + 0.6);
  return v < 0.06 ? 0.06 : v > 1 ? 1 : v;
};

/** A phone ring: two swells, then a rest. */
const cadence = (t: number) => {
  "worklet";
  const p = t % 2.3;
  const hit = (from: number) => (p > from && p < from + 0.5 ? Math.sin(((p - from) / 0.5) * Math.PI) ** 2 : 0);
  return hit(0.1) + hit(0.65);
};

const Blob: React.FC<{
  id: string;
  box: number;
  r: number;
  amp: number;
  t: SV;
  voice: SV;
  /** Their voice has no level to read, so it moves like speech. */
  talk?: boolean;
  tones: { from: string; to: string };
}> = ({ id, box, r, amp, t, voice, talk, tones }) => {
  const props = useAnimatedProps(() => ({
    d: blobPath(box / 2, r, amp, t.value, voice.value * (talk ? speech(t.value) : 1)),
  }));
  return (
    <Svg width={box} height={box} style={{ position: "absolute", left: (2 * r - box) / 2, top: (2 * r - box) / 2 }}>
      <Defs>
        <RadialGradient id={id} cx="38%" cy="22%" r="85%">
          <Stop offset="0" stopColor={tones.from} />
          <Stop offset="1" stopColor={tones.to} />
        </RadialGradient>
      </Defs>
      <APath animatedProps={props} fill={`url(#${id})`} />
    </Svg>
  );
};

/**
 * How far a layer is from the middle at one angle. It is never a plain circle.
 * Their voice moves all of it. My voice starts at my picture and fades as it runs
 * round. On my turn it leans towards me, and it keeps leaning in silence.
 */
const layerAt = (a: number, r: number, k: number, t: number, them: number, me: number, lean: number, soft: number) => {
  "worklet";
  let d = Math.abs(a - HOME) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return (
    r +
    soft * (3.1 * Math.sin(3 * a + t * 0.8 + 0.6) + 2.3 * Math.sin(2 * a - t * 0.6 + 1)) +
    them * k * (4.2 * Math.sin(3 * a + t * 3) + 2.6 * Math.sin(4 * a - t * 4.1)) +
    me * k * 9 * Math.exp(-0.85 * d) * Math.sin(6 * d - t * 11) +
    lean * k * 15 * Math.exp((-d * d) / 1.1) * (1 + 0.12 * Math.sin(t * 1.7))
  );
};

const ringPath = (r: number, k: number, t: number, them: number, me: number, lean: number, soft: number) => {
  "worklet";
  return closed(MID, POINTS, (a) => {
    "worklet";
    return layerAt(a, r, k, t, them, me, lean, soft);
  });
};

const Ring: React.FC<{ r: number; k: number; fill: number; t: SV; them: SV; me: SV; lean: SV; ringing: SV; caught: SV; color: string }> = ({
  r,
  k,
  fill,
  t,
  them,
  me,
  lean,
  ringing,
  caught,
  color,
}) => {
  const props = useAnimatedProps(() => ({
    d: ringPath(
      r + caught.value * 9,
      k,
      t.value + (r === INNER ? 0.5 : 0),
      them.value * speech(t.value) + ringing.value * cadence(t.value),
      me.value,
      lean.value,
      SOFT,
    ),
  }));
  return <APath animatedProps={props} fill={color} fillOpacity={fill} />;
};

/** Ringing: the layer itself leaves the caller, in waves. */
const Wave: React.FC<{ i: number; t: SV; color: string }> = ({ i, t, color }) => {
  const props = useAnimatedProps(() => {
    const p = t.value / 2.3 - i * 0.24;
    const f = p < 0 ? 0 : p % 1;
    return {
      d: ringPath(OUTER + f * 78, 1, t.value - i * 0.4, 0.55 + f * 1.1, 0, 0, 1.8),
      opacity: (1 - f) * (1 - f) * Math.min(1, f / 0.08) * 0.2,
    };
  });
  return <APath animatedProps={props} fill={color} />;
};

/** The turn on its way along the edge of the outer layer: a light with a tail. */
const Streak: React.FC<{ i: number; at: SV; on: SV; t: SV; lean: SV; color: string }> = ({ i, at, on, t, lean, color }) => {
  const props = useAnimatedProps(() => {
    const a = at.value - i * 0.026;
    const r = layerAt(a, OUTER, 1, t.value, 0, 0, lean.value, SOFT);
    return {
      cx: MID + r * Math.cos(a),
      cy: MID + r * Math.sin(a),
      opacity: on.value * (1 - i / STREAK) * (i === 0 ? 1 : 0.55),
    };
  });
  return <ACircle animatedProps={props} r={6 - i * 0.22} fill={color} />;
};

/** Thinking: three dots walk round the ring. */
const Walker: React.FC<{ i: number; t: SV; color: string }> = ({ i, t, color }) => {
  const props = useAnimatedProps(() => {
    const a = -Math.PI / 2 + t.value * 1.5 - i * 0.2;
    const r = INNER + 10 + Math.max(0, Math.sin(t.value * 7 - i * 0.9)) * 7;
    return { cx: MID + r * Math.cos(a), cy: MID + r * Math.sin(a) };
  });
  return <ACircle animatedProps={props} r={4.6} fill={color} />;
};

const CALLER_MOOD: Record<StagePhase, PersonMood> = {
  ready: "smile",
  dial: "wait",
  them: "talk",
  me: "listen",
  think: "think",
  end: "smile",
};

export const TurnRing: React.FC<{
  phase: StagePhase;
  /** The user's real microphone level, 0 to 1. */
  micLevel: SV;
  /** Null until the situation is known. */
  caller: AvatarManifest | null;
  me: AvatarManifest;
  /** The user asked for help: the other person looks at them, not away. */
  helping: boolean;
  /** The user threw their words up to them, so the turn does not also run along the edge. */
  thrown: boolean;
  /** Goes to 1 and back when the words arrive. */
  caught: SV;
}> = ({ phase, micLevel, caller, me, helping, thrown, caught }) => {
  const { colors, scheme } = useTheme();
  const reduced = useReducedMotion();
  const onScreen = useOnScreen();
  const line = colors.accentText.purple;
  const inCall = phase !== "ready" && phase !== "dial";

  const t = useSharedValue(0);
  const them = useSharedValue(0);
  const mine = useSharedValue(0);
  const myTurn = useSharedValue(0);
  const lean = useSharedValue(0);
  const ringing = useSharedValue(0);
  const streakAt = useSharedValue(0);
  const streakOn = useSharedValue(0);
  const callerPop = useSharedValue(1);
  const meAt = useSharedValue(TOP);
  const meSize = useSharedValue(0);
  const spoke = useSharedValue(0);
  const quiet = useSharedValue(0);

  const [speaking, setSpeaking] = useState(false);
  const [hush, setHush] = useState(false);
  const [nods, setNods] = useState(0);
  const nod = () => setNods((n) => n + 1);

  // One clock for all of it. It stops when nothing moves or nobody can see it.
  const frames = useFrameCallback((frame) => {
    const dt = Math.min(0.05, (frame.timeSincePreviousFrame ?? 16) / 1000);
    if (!reduced) t.value += dt;
    const level = micLevel.value * myTurn.value;
    mine.value += (level - mine.value) * Math.min(1, dt * (level > mine.value ? 26 : 11));
    if (myTurn.value === 0) return;
    if (level > SPEAKING) {
      if (spoke.value === 0) runOnJS(setSpeaking)(true);
      if (quiet.value > HUSH_S) runOnJS(setHush)(false);
      quiet.value = 0;
      spoke.value += dt;
      return;
    }
    const before = quiet.value;
    quiet.value += dt;
    if (before <= GAP_S && quiet.value > GAP_S && spoke.value > 0) {
      if (spoke.value > NOD_AFTER_S) runOnJS(nod)();
      runOnJS(setSpeaking)(false);
      spoke.value = 0;
    }
    if (before <= HUSH_S && quiet.value > HUSH_S) runOnJS(setHush)(true);
  }, false);
  const running = onScreen && phase !== "ready";
  useEffect(() => {
    frames.setActive(running);
    return () => frames.setActive(false);
  }, [running, frames]);

  const was = useRef<StagePhase>("ready");
  useEffect(() => {
    const from = was.current;
    was.current = phase;
    const soft = { duration: 380, easing: Easing.out(Easing.cubic) };
    const isMine = phase === "me";

    ringing.value = withTiming(phase === "dial" ? 1 : 0, soft);
    them.value = withTiming(phase === "them" ? 1 : 0, soft);
    myTurn.value = isMine ? 1 : 0;
    lean.value = withDelay(isMine && !reduced ? 300 : 0, withTiming(isMine ? 1 : 0, soft));
    spoke.value = 0;
    quiet.value = 0;
    setSpeaking(false);
    setHush(false);

    // My picture: rolls in when they pick up, grows on my turn, goes with the call.
    const size = !inCall ? 0 : isMine ? 1 : ME_SMALL;
    if (reduced) {
      meAt.value = HOME;
      meSize.value = size;
      callerPop.value = 1;
    } else {
      const arriving = inCall && (from === "ready" || from === "dial");
      if (arriving) {
        meAt.value = TOP;
        meAt.value = withSpring(HOME, { mass: 1, damping: 11, stiffness: 52 });
        callerPop.value = withSequence(
          withSpring(1.07, { damping: 9, stiffness: 240 }),
          withSpring(1, { damping: 8, stiffness: 170 }),
        );
      }
      meSize.value = inCall
        ? withDelay(isMine && !arriving ? 380 : 0, withSpring(size, { damping: 11, stiffness: 170 }))
        : withTiming(0, { duration: 160 });
    }

    // The turn runs along the ring to whoever has it now.
    const toMe = isMine && from === "them";
    const toThem = from === "me" && (phase === "think" || phase === "them");
    if (toMe || toThem) haptics.light();
    if ((toMe || (toThem && !thrown)) && !reduced) {
      streakAt.value = toMe ? -Math.PI * 1.15 : HOME + 0.3;
      streakAt.value = withTiming(toMe ? HOME - 0.2 : HOME + Math.PI * 1.32, {
        duration: 640,
        easing: Easing.inOut(Easing.cubic),
      });
      streakOn.value = withSequence(
        withTiming(1, { duration: 90 }),
        withDelay(430, withTiming(0, { duration: 170 })),
      );
    }
    // Only a new phase moves things. The rest are stable refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Both people rest at a fixed size. A size that never stops changing makes iOS
  // draw them blurry; the ring and their faces already show who is talking.
  const callerStyle = useAnimatedStyle(() => ({ transform: [{ scale: callerPop.value + caught.value * 0.05 }] }));
  const meStyle = useAnimatedStyle(() => {
    const r = OUTER + mine.value * 3;
    return {
      opacity: meSize.value > 0.05 ? 1 : 0,
      transform: [
        { translateX: MID + r * Math.cos(meAt.value) - ME / 2 },
        { translateY: MID + r * Math.sin(meAt.value) - ME / 2 },
        { scale: meSize.value },
        { rotate: `${(meAt.value - HOME) * 2.6}rad` },
      ],
    };
  });
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.8 + 0.2 * Math.max(them.value * speech(t.value), mine.value) }));

  const dark = scheme !== "light";
  return (
    <View style={styles.box} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Only on ink. The light scheme is flat: the two rings carry the caller. */}
      {dark ? (
        <Animated.View style={[styles.glow, glowStyle]}>
          <SoftGlow size={GLOW} color={CALLER_BACKDROP.dark} strength={0.34} />
        </Animated.View>
      ) : null}
      {phase === "dial" && !reduced ? (
        <Animated.View style={StyleSheet.absoluteFill} entering={FadeIn.duration(300)} exiting={FadeOut.duration(300)}>
          <Svg width={RING_BOX} height={RING_BOX}>
            {[0, 1].map((i) => (
              <Wave key={i} i={i} t={t} color={line} />
            ))}
          </Svg>
        </Animated.View>
      ) : null}
      <Svg width={RING_BOX} height={RING_BOX} style={StyleSheet.absoluteFill}>
        <Ring r={OUTER} k={1} fill={0.13} t={t} them={them} me={mine} lean={lean} ringing={ringing} caught={caught} color={line} />
        <Ring r={INNER} k={0.7} fill={0.2} t={t} them={them} me={mine} lean={lean} ringing={ringing} caught={caught} color={line} />
        {inCall && !reduced
          ? Array.from({ length: STREAK }, (_, i) => STREAK - 1 - i).map((i) => (
              <Streak key={i} i={i} at={streakAt} on={streakOn} t={t} lean={lean} color={line} />
            ))
          : null}
      </Svg>
      {phase === "think" ? (
        <Animated.View
          style={StyleSheet.absoluteFill}
          entering={reduced ? undefined : FadeIn.duration(300).delay(420)}
          exiting={reduced ? undefined : FadeOut.duration(240)}
        >
          <Svg width={RING_BOX} height={RING_BOX}>
            {[0, 1, 2].map((i) => (
              <Walker key={i} i={i} t={t} color={line} />
            ))}
          </Svg>
        </Animated.View>
      ) : null}
      {caller ? (
        <Animated.View style={[styles.caller, callerStyle]}>
          <Blob id="callerBlob" box={CALLER + 32} r={CALLER / 2} amp={13} t={t} voice={them} talk tones={dark ? CALLER_BLOB.dark : CALLER_BLOB.light} />
          <CallPerson
            look={caller}
            size={CALLER}
            fill={1.34}
            backdrop="transparent"
            mood={phase === "think" && helping ? "help" : phase === "me" && hush ? "hush" : CALLER_MOOD[phase]}
            nods={nods}
          />
        </Animated.View>
      ) : null}
      {inCall ? (
        <Animated.View style={[styles.me, meStyle]}>
          <Blob id="meBlob" box={ME + 16} r={ME / 2} amp={6.5} t={t} voice={mine} tones={ME_BLOB} />
          <CallPerson look={me} size={ME} fill={1.3} backdrop="transparent" mood={speaking ? "talk" : "smile"} />
        </Animated.View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { width: RING_BOX, height: RING_BOX },
  glow: { position: "absolute", left: (RING_BOX - GLOW) / 2, top: (RING_BOX - GLOW) / 2 },
  caller: { position: "absolute", left: (RING_BOX - CALLER) / 2, top: (RING_BOX - CALLER) / 2 },
  me: { position: "absolute", left: 0, top: 0 },
});
