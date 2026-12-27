import React from "react";
import Animated, { useAnimatedProps, type SharedValue } from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";

import { mix } from "../../design-system";
import { GIVING_HAND } from "./givingHand";
import { ART_INK, SKIN_SHADE } from "./artInk";

/** The part of the hand drawing that is used. */
export const HAND_BOX = { x: 180, y: 480, w: 1140, h: 1010 };

/** One drawn hand for every friend: the skin takes the friend's own colour. */
export const GivingHand = ({ layers, skin, scale }: { layers: string[]; skin: string; scale: number }) => {
  const shade = mix(skin, SKIN_SHADE, 0.3);
  const fill: Record<string, string> = { hand: ART_INK, fLine: ART_INK, skin, fSkin: skin, shade, fShade: shade };
  const { x, y, w, h } = HAND_BOX;
  return (
    <Svg width={w * scale} height={h * scale} viewBox={`${x} ${y} ${w} ${h}`}>
      <G transform="translate(0 1600) scale(1 -1)">
        {layers.flatMap((l) => GIVING_HAND[l].map((d, n) => <Path key={l + n} d={d} fill={fill[l]} fillRule="evenodd" />))}
      </G>
    </Svg>
  );
};

const APath = Animated.createAnimatedComponent(Path);
const REST = [131, 672, 113, 681, 104, 690, 96, 698, 84, 716, 76, 729, 67, 744, 62, 752, 55, 764, 50, 772];
const UP = [131, 672, 113, 681, 92, 687, 68, 700, 58, 722, 51, 738, 50, 756, 49, 768, 50, 780, 51, 792];
const line = (q: number) => {
  "worklet";
  const n = REST.map((a, i) => a + (UP[i] - a) * q);
  const f = (i: number) => `${n[i].toFixed(1)} ${n[i + 1].toFixed(1)}`;
  return `M${f(0)}C${f(2)} ${f(4)} ${f(4)}C${f(6)} ${f(8)} ${f(8)}C${f(10)} ${f(12)} ${f(12)}C${f(14)} ${f(16)} ${f(16)}`;
};
const NUDGE = "translate(1.6 2.7)";

/** The arm is part of the body: the shoulder line itself rises into the arm, so there is one outline. */
export function GivingShoulder({ arm, fill, width, height }: { arm: SharedValue<number>; fill: string; width: number; height: number }) {
  const inside = useAnimatedProps(() => ({ d: `${line(arm.value)}L104 792L104 740C106 712 116 694 134 680Z` }));
  const edge = useAnimatedProps(() => ({ d: line(arm.value) }));
  return (
    <Svg width={width} height={height} viewBox="0 0 500 1087">
      <APath animatedProps={inside} fill={fill} transform={NUDGE} />
      <APath animatedProps={edge} fill="none" stroke={ART_INK} strokeWidth={6.2} transform={NUDGE} strokeLinecap="round" />
    </Svg>
  );
}
