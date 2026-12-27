import React, { forwardRef, useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from "react-native-reanimated";

import type { Friend } from "../../friends/friends";
import { haptics } from "../../design-system";
import { Pip, type PipHandle } from "../Pip/Pip";
import { CharmArt } from "./CharmArt";
import { GivingHand, GivingShoulder, HAND_BOX } from "./GivingArm";

/**
 * Everything is placed on one drawing board and the board is scaled as a whole,
 * so the arm, the hand and the charm meet the body on every phone.
 */
const W = 402;
const H = 604;
const PIP = W * 0.98;
const PIP_H = (PIP * 322) / 372;
const UNIT = PIP / 372;
const PIP_TOP = H + 6 - PIP_H;
export const STAGE = {
  w: W,
  /** How much of the board the friend needs, from the hat down. */
  friend: PIP_H + 24,
  // The still picture and the live one have different frames; this puts one on the other.
  shade: 340 * UNIT,
  shadeLeft: (W - PIP) / 2 + 14 * UNIT,
  shadeTop: PIP_TOP - 24 * UNIT,
};
const U = 0.116;
const ARM_W = HAND_BOX.w * U;
const ARM_H = HAND_BOX.h * U;
const ARM_L = W * 0.155;
const ARM_T = H - ARM_H + 13;
const CHARM = W * 0.52;
/** The charm's size in the hand. */
const SMALL = 0.37;
const PALM_X = ARM_L + (850 - HAND_BOX.x) * U - W / 2;
const PALM_Y = ARM_T + (1130 - HAND_BOX.y) * U - (CHARM * SMALL) / 2;

const soft = Easing.inOut(Easing.cubic);
const GIVEN_AT = 3900;

export function useGift(who: RefObject<PipHandle | null>, sleeps: boolean, still: boolean) {
  const sink = useSharedValue(0);
  const arm = useSharedValue(0);
  const shoulder = useSharedValue(0);
  const hold = useSharedValue(0);
  const come = useSharedValue(0);
  const asleep = useSharedValue(0);
  const gone = useSharedValue(0);
  const [given, setGiven] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const all = useMemo(() => [sink, arm, shoulder, hold, come, asleep], [sink, arm, shoulder, hold, come, asleep]);
  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    all.forEach(cancelAnimation);
  }, [all]);
  useEffect(() => stop, [stop]);

  /** The end of the scene, at once: a tap, or a phone that asks for less motion. */
  const skip = useCallback(() => {
    stop();
    const quick = { duration: still ? 0 : 280, easing: soft };
    sink.value = withTiming(1, quick);
    arm.value = withTiming(1, { duration: 0 });
    hold.value = 0;
    come.value = withTiming(1, quick);
    asleep.value = withTiming(sleeps ? 1 : 0, quick);
    setGiven(true);
  }, [stop, still, sleeps, sink, arm, hold, come, asleep]);

  const play = useCallback(() => {
    if (still) {
      // Less motion: one still picture of the friend holding it out, then the charm.
      who.current?.face("smile");
      shoulder.value = 1;
      arm.value = 1;
      timer.current = setTimeout(skip, GIVEN_AT);
      return;
    }
    void who.current?.perform([
      { at: 0, face: "smile" },
      { at: 400, look: [-0.25, 0.9], face: "warm" },
      { at: 1900, look: [0, 0.1], face: "smile" },
    ]);
    shoulder.value = withDelay(350, withTiming(1, { duration: 1000, easing: soft }));
    arm.value = withDelay(550, withTiming(1, { duration: 900, easing: Easing.bezier(0.2, 0.9, 0.25, 1.04) }));
    hold.value = withDelay(1700, withSequence(withTiming(1, { duration: 700, easing: soft }), withDelay(500, withTiming(0, { duration: 600, easing: soft }))));
    sink.value = withDelay(3100, withTiming(1, { duration: 850, easing: Easing.in(Easing.cubic) }));
    come.value = withDelay(3500, withTiming(1, { duration: 950, easing: soft }));
    if (sleeps) asleep.value = withDelay(5000, withTiming(1, { duration: 900, easing: soft }));
    timer.current = setTimeout(() => {
      haptics.light();
      setGiven(true);
    }, GIVEN_AT);
  }, [still, skip, who, sleeps, shoulder, arm, hold, sink, come, asleep]);

  /** The charm is kept and the friend stands there again, for one question. */
  const putAway = useCallback(() => {
    stop();
    const t = { duration: still ? 0 : 420, easing: soft };
    gone.value = withTiming(1, t);
    arm.value = 0;
    shoulder.value = 0;
    sink.value = withTiming(0, { duration: still ? 0 : 700, easing: Easing.out(Easing.cubic) });
    who.current?.face("smile");
  }, [stop, still, gone, arm, shoulder, sink, who]);

  return { sink, arm, shoulder, hold, come, asleep, gone, given, play, skip: given ? undefined : skip, putAway };
}

interface Props {
  friend: Friend;
  ground: string;
  scale: number;
  /** How high the sheet under the friend stands. */
  lift: SharedValue<number>;
  /** The screen. */
  width: number;
  height: number;
  gift: ReturnType<typeof useGift>;
  /** The charm is on stage. */
  held: boolean;
  children?: React.ReactNode;
}

/** The friend, standing on the sheet's edge. In `gift` they hold their charm out and it comes to you. */
export const GiftScene = forwardRef<PipHandle, Props>(function GiftScene({ friend, ground, scale, lift, width, height, gift, held, children }, ref) {
  const { sink, arm, shoulder, hold, come, asleep, gone } = gift;
  const { skin, collar } = friend.look.colors as Record<string, string>;
  const stand = useAnimatedStyle(() => ({ transform: [{ translateY: (H * (1 - scale)) / 2 - lift.value }, { scale }] }), [scale]);
  const armStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - arm.value) * (ARM_H + 30) }, { scale: 0.86 + 0.14 * arm.value + 0.05 * hold.value }],
  }));
  const down = useAnimatedStyle(() => ({ transform: [{ translateY: sink.value * (PIP_H + 40) }] }));
  const shoulderStyle = useAnimatedStyle(() => ({ opacity: shoulder.value > 0.002 ? 1 : 0 }));
  const charm = useAnimatedStyle(() => {
    const q = come.value;
    // The middle of the space above the sheet, on the board.
    const middle = H - (height - lift.value) / 2 / scale;
    const a = q > 0 ? 1 : arm.value;
    const size = SMALL * (0.86 + 0.14 * a + 0.05 * hold.value);
    return {
      opacity: 1 - gone.value,
      transform: [
        { translateX: PALM_X * (1 - q) },
        { translateY: (PALM_Y + (1 - a) * (ARM_H + 30)) * (1 - q) + middle * q - CHARM / 2 },
        { scale: size + (1 - size) * q },
      ],
    };
  }, [height, scale]);
  return (
    <Animated.View pointerEvents="none" style={[styles.board, { left: (width - W) / 2 }, stand]}>
      <Animated.View style={[StyleSheet.absoluteFill, down]}>
        <View style={styles.friend}>
          <Pip ref={ref} look={friend.look} size={PIP} face="smile" blob={false} labNoCut />
        </View>
        {held ? (
          <>
            <Animated.View style={[styles.shoulder, shoulderStyle]}>
              <GivingShoulder arm={shoulder} fill={collar} width={W} height={874} />
            </Animated.View>
            <Animated.View style={[styles.hand, armStyle]}>
              <GivingHand layers={["hand", "skin", "shade"]} skin={skin} scale={U} />
            </Animated.View>
          </>
        ) : null}
        {children}
      </Animated.View>
      {held ? (
        <>
          <Animated.View style={[styles.charm, charm]}>
            <CharmArt friend={friend} size={CHARM} ground={ground} asleep={asleep} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, down]}>
            <Animated.View style={[styles.hand, armStyle]}>
              <GivingHand layers={["fLine", "fSkin", "fShade"]} skin={skin} scale={U} />
            </Animated.View>
          </Animated.View>
        </>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  board: { position: "absolute", bottom: 0, width: W, height: H },
  friend: { position: "absolute", left: (W - PIP) / 2, top: PIP_TOP, width: PIP, height: PIP_H },
  shoulder: { position: "absolute", left: 0, top: 0 },
  hand: { position: "absolute", left: ARM_L, top: ARM_T, width: ARM_W, height: ARM_H },
  charm: { position: "absolute", left: (W - CHARM) / 2, top: 0, width: CHARM, height: CHARM },
});
