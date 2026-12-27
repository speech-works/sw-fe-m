import React, { useEffect, useRef } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { duration, easing, radius, space, spacing, useTheme } from "../../design-system";

/**
 * The sheet under a friend. Its card is one fixed drawing that slides to the
 * height of each step, and the new words fade in once it is there. Animating
 * the height itself laid out the whole avatar again on every frame and froze
 * the screen.
 */
export function VisitSheet({ step, lift, still, children }: { step: string; lift: SharedValue<number>; still: boolean; children: React.ReactNode }) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const shown = useSharedValue(1);
  const seen = useRef(step);
  useEffect(() => {
    if (seen.current === step) return;
    seen.current = step;
    shown.value = 0;
    shown.value = withDelay(still ? 0 : duration.fast, withTiming(1, { duration: duration.reveal, easing: easing.out }));
  }, [step, still, shown]);
  const onHeight = (h: number) => {
    lift.value = !lift.value || still ? h : withTiming(h, { duration: duration.reveal, easing: easing.out });
  };
  const card = useAnimatedStyle(() => ({ transform: [{ translateY: height - lift.value }] }));
  const words = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.card, { height, backgroundColor: colors.background.canvas }, card]} />
      <View style={styles.place} pointerEvents="box-none" onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
        <ScrollView
          key={step}
          style={{ maxHeight: height * 0.62 }}
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.inside, { paddingBottom: inset.bottom + spacing.lg }]}
        >
          <Animated.View style={[styles.words, words]}>{children}</Animated.View>
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: { position: "absolute", top: 0, left: 0, right: 0, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet },
  place: { position: "absolute", left: 0, right: 0, bottom: 0 },
  inside: { paddingHorizontal: space.screenX + spacing.xs, paddingTop: spacing["3xl"] },
  words: { gap: spacing["2xl"] },
});
