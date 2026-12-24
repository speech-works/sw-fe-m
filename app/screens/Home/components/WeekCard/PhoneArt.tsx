import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { SoftGlow, useBreath } from "../../../../components/SoftGlow";
import { easing, useOnScreen, useTheme } from "../../../../design-system";

const DEPTH =
  "M10.5 7.7c1.6-1.6 4.1-1.9 6-.6l6 4.1c1.9 1.3 2.6 3.8 1.6 5.9l-2.4 5.1c1.4 2.8 3.4 4.8 6.2 6.2L33 26c2.1-1 4.6-.3 5.9 1.6l4.1 6c1.3 1.9 1 4.4-.6 6l-3.3 3.3c-2.6 2.6-6.6 3.4-10 1.9C17.5 39.7 8.3 30.5 3.2 18.9c-1.5-3.4-.7-7.4 1.9-10l3.3-3.3 2.1 2.1Z";
const FACE =
  "M10.5 4.7c1.6-1.6 4.1-1.9 6-.6l6 4.1c1.9 1.3 2.6 3.8 1.6 5.9l-2.4 5.1c1.4 2.8 3.4 4.8 6.2 6.2L33 23c2.1-1 4.6-.3 5.9 1.6l4.1 6c1.3 1.9 1 4.4-.6 6l-3.3 3.3c-2.6 2.6-6.6 3.4-10 1.9C17.5 36.7 8.3 27.5 3.2 15.9c-1.5-3.4-.7-7.4 1.9-10l3.3-3.3 2.1 2.1Z";

/** The Weekly Call's phone. It rings only while a call is open; asleep, it is dim and still. */
export const Handset: React.FC<{ size: number; ringing?: boolean }> = ({ size, ringing = false }) => {
  const { colors, scheme } = useTheme();
  const edge = (size * 2) / 47;
  const turn = useSharedValue(0);
  const reduced = useReducedMotion();
  const onScreen = useOnScreen();
  useEffect(() => {
    if (!ringing || reduced || !onScreen) {
      turn.value = 0;
      return;
    }
    turn.value = withRepeat(
      withSequence(
        withDelay(700, withTiming(1, { duration: 60 })),
        withRepeat(withSequence(withTiming(-1, { duration: 80 }), withTiming(1, { duration: 80 })), 5),
        withTiming(0, { duration: 120 }),
        withDelay(1300, withTiming(0, { duration: 10 })),
      ),
      -1,
    );
    return () => cancelAnimation(turn);
  }, [ringing, reduced, onScreen, turn]);
  const shake = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 7}deg` }] }));
  return (
    <Animated.View style={[{ width: size, height: size, opacity: ringing ? 1 : 0.38 }, shake]}>
      {/* The drawing is 47 wide; 2 more on each side, so the edge is never cut. */}
      <Svg
        width={size + 2 * edge}
        height={size + 2 * edge}
        viewBox="-2 -3.5 51 51"
        style={{ position: "absolute", left: -edge, top: -edge }}
      >
        {/* The cream phone is lost on light paper, so it gets a dark edge there. */}
        {scheme === "light"
          ? [DEPTH, FACE].map((d) => (
              <Path key={d} d={d} fill={colors.text.primary} stroke={colors.text.primary} strokeWidth={2.4} strokeLinejoin="round" />
            ))
          : null}
        <Path
          d={DEPTH}
          fill="#5D45B8"
        />
        <Path
          d={FACE}
          fill="#FFF4D8"
        />
        <Path
          d="M9.1 7.6c1.3-1.3 3.2-1.5 4.7-.5l5.4 3.7c1.5 1 2 2.9 1.2 4.5l-2.3 4.9c2 4.3 5.4 7.7 9.7 9.7l4.9-2.3c1.6-.8 3.5-.3 4.5 1.2l3.7 5.4c1 1.5.8 3.4-.5 4.7"
          fill="none"
          stroke="#FF8D72"
          strokeWidth={2.8}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
};

/** Two sound lines that pop beside a ringing phone. */
const SoundLines: React.FC = () => {
  const { colors } = useTheme();
  const breath = useBreath(true, 420);
  const pop = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.75 * breath.value,
    transform: [{ scale: 0.85 + 0.2 * breath.value }],
  }));
  return (
    <Animated.View style={pop}>
      <Svg width={26} height={30} viewBox="0 0 26 30">
        <Path
          d="M6 25 C1 18 1 11 6 4 M15 22 C12 17 12 12 15 7"
          stroke={colors.accent.warning}
          strokeWidth={3.4}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
};

const HopOnRing: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const up = useSharedValue(0);
  const reduced = useReducedMotion();
  const onScreen = useOnScreen();
  useEffect(() => {
    if (reduced || !onScreen) {
      up.value = 0;
      return;
    }
    up.value = withRepeat(
      withSequence(
        withDelay(700, withTiming(1, { duration: 170, easing: easing.out })),
        withSpring(0, { mass: 0.6, damping: 6, stiffness: 190 }),
        withDelay(900, withTiming(0, { duration: 10 })),
      ),
      -1,
    );
    return () => cancelAnimation(up);
  }, [reduced, onScreen, up]);
  const hop = useAnimatedStyle(() => ({
    transform: [{ translateY: -14 * up.value }, { scale: 1 + 0.05 * up.value }],
  }));
  return <Animated.View style={hop}>{children}</Animated.View>;
};

/** The small card's art. Open: the phone hops out over the card's top edge, so the card must not clip. */
export const CardPhone: React.FC<{ open: boolean; cardRadius: number }> = ({ open, cardRadius }) => {
  const { colors, scheme } = useTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[StyleSheet.absoluteFill, { overflow: "hidden", borderRadius: cardRadius }]}>
        {/* The light scheme is flat: the phone stands there without a glow. */}
        {scheme === "dark" ? (
          <View style={{ position: "absolute", right: open ? -70 : -80, top: -90 }}>
            <SoftGlow size={260} color={colors.accent.warning} strength={open ? 0.55 : 0.12} />
          </View>
        ) : null}
        {open ? null : (
          <View style={{ position: "absolute", right: 6, top: 8 }}>
            <Handset size={74} />
          </View>
        )}
      </View>
      {open ? (
        <View style={{ position: "absolute", right: -10, top: -30 }}>
          <HopOnRing>
            <Handset size={116} ringing />
          </HopOnRing>
          <View style={{ position: "absolute", left: -16, top: 34 }}>
            <SoundLines />
          </View>
        </View>
      ) : null}
    </View>
  );
};

/** The pop-up's phone with its light. The light grows with the days done. */
export const LitPhone: React.FC<{ size: number; glow: number; open: boolean; amount: number }> = ({
  size,
  glow,
  open,
  amount,
}) => {
  const { colors, scheme } = useTheme();
  const breath = useBreath(open);
  const light = useAnimatedStyle(() => ({
    opacity: 0.8 + breath.value * 0.2,
    transform: [{ scale: 0.96 + breath.value * 0.1 }],
  }));
  const offset = (size - glow) / 2;
  return (
    <View style={{ width: size, height: size }}>
      {scheme === "dark" ? (
        <Animated.View style={[{ position: "absolute", left: offset, top: offset }, light]}>
          <SoftGlow
            size={glow}
            color={colors.accent.warning}
            strength={0.2 * (0.4 + 0.6 * amount)}
          />
        </Animated.View>
      ) : null}
      <Handset size={size} ringing={open} />
    </View>
  );
};
