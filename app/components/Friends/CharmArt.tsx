import React from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import type { Friend } from "../../friends/friends";
import { mix, useTheme } from "../../design-system";

/** A charm: in colour when it is awake, a silhouette while it sleeps. `asleep` can be a moving value (0 awake, 1 asleep). */
export function CharmArt({ friend, size, ground, asleep }: { friend: Friend; size: number; ground: string; asleep: boolean | SharedValue<number> }) {
  const { colors } = useTheme();
  const box = { width: size, height: size };
  const shade = (
    <Image source={friend.charm.art} resizeMode="contain" tintColor={mix(ground, colors.background.canvas, 0.62)} style={box} accessible={false} />
  );
  const moving = typeof asleep === "boolean" ? null : asleep;
  const fade = useAnimatedStyle(() => ({ opacity: moving ? moving.value : 1 }));
  if (asleep === true) return shade;
  return (
    <View style={box}>
      <Image source={friend.charm.art} resizeMode="contain" style={box} accessible={false} />
      {moving ? <Animated.View style={[StyleSheet.absoluteFill, fade]}>{shade}</Animated.View> : null}
    </View>
  );
}
