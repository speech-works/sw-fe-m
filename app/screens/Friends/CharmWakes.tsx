import React, { useEffect, useState } from "react";
import { StatusBar, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CharmArt } from "../../components/Friends/CharmArt";
import { Rings } from "../../components/Friends/pieces";
import { FRIENDS, type FriendId } from "../../friends/friends";
import { Button, Text, haptics, radius, spacing, useTheme } from "../../design-system";
import { useFriendsStore } from "../../stores/friends";

/** The last day of a program: the silhouette gets its colour, then its words. */
export function CharmWakes({ id, onClose }: { id: FriendId; onClose: () => void }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const still = useReducedMotion();
  const friend = FRIENDS[id];
  const ground = colors.accent[friend.tint];
  const [panel, setPanel] = useState(236 + inset.bottom);
  const middle = (height - panel) / 2;
  const art = Math.min(width * 0.52, 260);
  const asleep = useSharedValue(still ? 0 : 1);
  const pop = useSharedValue(0);
  const sheet = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    useFriendsStore.getState().wokenSeen(id);
    if (still) return;
    const soft = Easing.inOut(Easing.cubic);
    const out = Easing.out(Easing.cubic);
    asleep.value = withDelay(1100, withTiming(0, { duration: 1000, easing: soft }));
    pop.value = withDelay(900, withSequence(withTiming(1, { duration: 700, easing: out }), withTiming(0, { duration: 800, easing: soft })));
    sheet.value = withDelay(2300, withTiming(1, { duration: 420, easing: out }));
    const t = setTimeout(() => haptics.success(), 1500);
    return () => clearTimeout(t);
  }, [id, still, asleep, pop, sheet]);
  const grow = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.1 * pop.value }] }));
  const up = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - sheet.value) * panel }] }));
  return (
    <View style={[styles.screen, { backgroundColor: ground }]}>
      <StatusBar barStyle="dark-content" />
      <Rings color={ground} width={width} middle={middle} />
      <Animated.View style={[{ position: "absolute", left: (width - art) / 2, top: middle - art / 2 }, grow]}>
        <CharmArt friend={friend} size={art} ground={ground} asleep={asleep} />
      </Animated.View>
      <Animated.View
        onLayout={(e) => setPanel(e.nativeEvent.layout.height)}
        style={[styles.panel, { backgroundColor: colors.background.canvas, paddingBottom: inset.bottom + spacing.lg }, up]}
      >
        <View style={styles.words}>
          <Text variant="h1" center accessibilityRole="header">
            {friend.charm.words}
          </Text>
          <Text variant="body" color="secondary" center>
            {`${friend.charm.name} is awake`}
          </Text>
        </View>
        <Button label="Keep it close" onPress={onClose} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden" },
  panel: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    padding: spacing["2xl"],
    paddingTop: spacing["3xl"],
    gap: spacing["3xl"],
  },
  words: { gap: spacing.sm },
});
