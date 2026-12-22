import React, { useEffect, useId } from "react";
import {
  cancelAnimation,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { easing, useOnScreen } from "../design-system";

/** Light that fades to nothing, so art has no edge against the screen it sits on. */
export const SoftGlow: React.FC<{ color: string; size: number; strength?: number }> = ({
  color,
  size,
  strength = 0.4,
}) => {
  const id = `glow${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={strength} />
          <Stop offset="0.45" stopColor={color} stopOpacity={strength * 0.42} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
};

/** 0 to 1 and back while `on`. Still when unseen or with reduced motion. */
export function useBreath(on: boolean, halfPeriodMs = 1800) {
  const v = useSharedValue(0);
  const reduced = useReducedMotion();
  const onScreen = useOnScreen();
  useEffect(() => {
    if (!on || reduced || !onScreen) {
      v.value = withTiming(on ? 1 : 0);
      return;
    }
    v.value = withRepeat(withTiming(1, { duration: halfPeriodMs, easing: easing.loop }), -1, true);
    return () => cancelAnimation(v);
  }, [on, reduced, onScreen, halfPeriodMs, v]);
  return v;
}
