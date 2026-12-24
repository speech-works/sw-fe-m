/**
 * The art on Explore's four "Jump In" tiles (founder, 2026-12-24): people from our own avatar kit lean into the card, and
 * the card's own colour moves softly behind them, each in a way that says what is inside:
 *   Reading    lines of text; one word after another lights up
 *   Fun        a burst of energy turns slowly
 *   Cognitive  rings grow and shrink like a slow breath, and the saint rises with it
 *   Exposure   the voice travels from one person to the other
 *
 * The people are still pictures (app/assets/practice-tiles, drawn by design/practice-tiles/render.mjs). Only the
 * background moves, on the UI thread, and only while `active` (Explore is the screen in front). Reduced motion: everything rests.
 * Everything is laid out on a 180 x 200 card and scaled to the real one.
 */
import React, { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { easing, mix, useMotion, useTheme } from "../../../design-system";

export type PracticeTile = "reading" | "fun" | "cognitive" | "exposure";

const PEOPLE = {
  reading: require("../../../assets/practice-tiles/reading.png"),
  fun: require("../../../assets/practice-tiles/fun.png"),
  cognitive: require("../../../assets/practice-tiles/cognitive.png"),
  exposure: require("../../../assets/practice-tiles/exposure.png"),
} as const;

/** The card the art is drawn on; the real tile has the same shape. */
const CARD_W = 180;
const CARD_H = 200;

/** Bespoke ambient periods (ms), slow on purpose. */
const WORD_PERIOD = 520;
const RAY_PERIOD = 6000;
const BREATH_PERIOD = 4000;
const VOICE_PERIOD = 4000;

/** 0 to 1 again and again while `active`; stands at `rest` otherwise. */
function useLoop(period: number, active: boolean, rest: number, breathe = false): SharedValue<number> {
  const { reduced } = useMotion();
  const t = useSharedValue(rest);
  useEffect(() => {
    if (!active || reduced) {
      cancelAnimation(t);
      if (reduced) t.value = rest;
      return;
    }
    t.value = 0;
    t.value = withRepeat(withTiming(1, { duration: period, easing: breathe ? easing.loop : easing.linear }), -1, breathe);
    return () => cancelAnimation(t);
  }, [active, reduced, period, rest, breathe, t]);
  return t;
}

type LayerProps = { k: number; base: string; white: string; active: boolean };

// Reading: rows of words, as [x, y, width].
const WORD_H = 9;
const WORDS: [number, number, number][] = [
  [34, 22, 48, 30], [20, 44, 28, 38], [46, 24, 36, 26], [28, 40, 22, 44], [40, 30, 34, 30], [24, 36, 46, 24], [36, 30, 26, 42],
].flatMap((row, r) => {
  let x = 14;
  return row.flatMap((w) => {
    const word: [number, number, number] = [x, 76 + r * 19, Math.min(w, CARD_W - 12 - x)];
    x += w + 8;
    return word[2] > 8 ? [word] : [];
  });
});
/** The words you can see beside the reader's head: these light up, in reading order. */
const SEEN = WORDS.filter(([x, y, w]) => y < 90 || x + w < 44 || x > 136);

function Lines({ k, base, white, active }: LayerProps) {
  const t = useLoop(WORD_PERIOD * SEEN.length, active, 1.5 / SEEN.length);
  const lit = useAnimatedStyle(() => {
    const at = Math.min(t.value * SEEN.length, SEEN.length - 0.001);
    const [x, y, w] = SEEN[Math.floor(at)];
    return { left: x * k, top: y * k, width: w * k, opacity: Math.sin((at % 1) * Math.PI) * 0.85 };
  });
  return (
    <>
      <Svg width={CARD_W * k} height={CARD_H * k} viewBox={`0 0 ${CARD_W} ${CARD_H}`} style={StyleSheet.absoluteFill}>
        {WORDS.map(([x, y, w], i) => (
          <Rect key={i} x={x} y={y} width={w} height={WORD_H} rx={WORD_H / 2} fill={mix(base, white, 0.22)} />
        ))}
      </Svg>
      <Animated.View style={[styles.free, { height: WORD_H * k, borderRadius: (WORD_H * k) / 2, backgroundColor: white }, lit]} />
    </>
  );
}

// Fun: rays from behind his face. One turn of the loop moves each ray to where the next one was, so it never jumps.
const RAYS = 14;
const RAY_R = 184; // reaches the farthest corner of the card
const RAY_PATH = Array.from({ length: RAYS }, (_, i) => {
  const point = (a: number) => `${(RAY_R * (1 + Math.cos(a))).toFixed(2)} ${(RAY_R * (1 + Math.sin(a))).toFixed(2)}`;
  const from = (i * 2 * Math.PI) / RAYS;
  return `M${RAY_R} ${RAY_R}L${point(from)}L${point(from + Math.PI / RAYS)}Z`;
}).join("");

function Rays({ k, base, white, active }: LayerProps) {
  const t = useLoop(RAY_PERIOD, active, 0.1);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${(t.value * 360) / RAYS}deg` }] }));
  const side = RAY_R * 2 * k;
  return (
    <Animated.View style={[styles.free, { left: 98 * k - side / 2, top: 150 * k - side / 2, width: side, height: side }, turn]}>
      <Svg width={side} height={side} viewBox={`0 0 ${RAY_R * 2} ${RAY_R * 2}`}>
        <Path d={RAY_PATH} fill={mix(base, white, 0.32)} />
      </Svg>
    </Animated.View>
  );
}

/** Round shapes that share one centre; the whole group is scaled. */
const disc = (cx: number, cy: number, r: number, k: number) =>
  ({ left: (cx - r) * k, top: (cy - r) * k, width: r * 2 * k, height: r * 2 * k, borderRadius: r * k }) as const;

// Cognitive: rings that breathe.
const BREATH_RINGS = [[150, 0.08], [120, 0.15], [92, 0.23], [66, 0.34]] as const;

function Breath({ k, base, white, breath }: LayerProps & { breath: SharedValue<number> }) {
  const swell = useAnimatedStyle(() => ({ transform: [{ scale: 0.94 + breath.value * 0.12 }] }));
  const R = BREATH_RINGS[0][0];
  return (
    <Animated.View style={[styles.free, disc(90, 146, R, k), swell]}>
      {BREATH_RINGS.map(([r, light]) => (
        <View key={r} style={[styles.free, disc(R, R, r, k), { backgroundColor: mix(base, white, light) }]} />
      ))}
    </Animated.View>
  );
}

// Exposure: each ring is VOICE_STEP times the one inside it, so growing the group by one step lands every ring exactly on
// the next one and the loop never jumps.
const VOICE_STEP = 1.34;
const VOICE_RINGS = Array.from({ length: 7 }, (_, i) => 34 * VOICE_STEP ** i);
const VOICE_R = VOICE_RINGS[VOICE_RINGS.length - 1];

function Voice({ k, base, white, active }: LayerProps) {
  const t = useLoop(VOICE_PERIOD, active, 0.3);
  const travel = useAnimatedStyle(() => ({ transform: [{ scale: VOICE_STEP ** t.value }] }));
  return (
    <Animated.View style={[styles.free, disc(52, 162, VOICE_R, k), travel]}>
      {VOICE_RINGS.map((r) => (
        <View key={r} style={[styles.free, disc(VOICE_R, VOICE_R, r, k), { borderWidth: r * 0.1 * k, borderColor: mix(base, white, 0.22) }]} />
      ))}
    </Animated.View>
  );
}

/** The saint rises a little as the rings open, and settles as they close. */
function CognitiveArt(p: LayerProps) {
  const breath = useLoop(BREATH_PERIOD, p.active, 0.5, true);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - breath.value) * 3 * p.k }] }));
  return (
    <>
      <Breath {...p} breath={breath} />
      <Animated.View style={[StyleSheet.absoluteFill, rise]}><Person tile="cognitive" /></Animated.View>
    </>
  );
}

const Person = ({ tile }: { tile: PracticeTile }) => (
  <Image source={PEOPLE[tile]} resizeMode="cover" style={styles.person} accessible={false} />
);

const BACKGROUND = { reading: Lines, fun: Rays, exposure: Voice } as const;

function PracticeTileArt({ tile, base, width, active }: { tile: PracticeTile; base: string; width: number; active: boolean }) {
  const { colors } = useTheme();
  const layer: LayerProps = { k: width / CARD_W, base, white: colors.surface.inverse, active };
  if (tile === "cognitive") return <View pointerEvents="none" style={StyleSheet.absoluteFill}><CognitiveArt {...layer} /></View>;
  const Background = BACKGROUND[tile];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Background {...layer} />
      <Person tile={tile} />
    </View>
  );
}

export default React.memo(PracticeTileArt);

const styles = StyleSheet.create({
  free: { position: "absolute" },
  person: { ...StyleSheet.absoluteFillObject, width: undefined, height: undefined },
});
