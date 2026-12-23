import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import {
  Button,
  Icon,
  Sheet,
  Text,
  fonts,
  icons,
  primaryEdge,
  radius,
  size,
  spacing,
  spring,
  useTheme,
  withAlpha,
} from "../../../../design-system";
import type { WeeklyCall } from "../../../../api/weeklyCall";
import { weekCardView } from "../../../../util/functions/weekCard";
import { LitPhone } from "./PhoneArt";

interface Props {
  call: WeeklyCall;
  onPractise: () => void;
  onTake: () => void;
  onPickAnother: () => void;
}

const ARC = 122;
const DAY = 40;
const PHONE = 124;
/** The sheet's handle row and this body's own top padding sit above the days. */
const ABOVE_DAYS = 49;

/** One practice day. Days already done land one after another. */
const Day: React.FC<{ n: number; done: boolean }> = ({ n, done }) => {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const land = useSharedValue(done && !reduced ? 0 : 1);
  useEffect(() => {
    if (done && !reduced) land.value = withDelay(350 + n * 130, withSpring(1, spring.bouncy));
  }, [done, reduced, n, land]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: land.value }] }));
  return (
    <View style={styles.day}>
      <View style={[styles.dayFill, { backgroundColor: withAlpha(colors.text.primary, 0.07) }]}>
        <Text variant="caption" color="secondary" style={styles.bold}>
          {n}
        </Text>
      </View>
      {done ? (
        <Animated.View style={[styles.dayFill, { backgroundColor: colors.action.primary }, primaryEdge(colors), pop]}>
          <Icon name={icons.check} size={size.icon} color={colors.action.onPrimary} />
        </Animated.View>
      ) : null}
    </View>
  );
};

/** The days stand in an arc over the phone they open. */
const DayArc: React.FC<{ done: number; needed: number }> = ({ done, needed }) => (
  <View style={styles.arc} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {Array.from({ length: needed }, (_, i) => {
      const angle = Math.PI * (1 - i / (needed - 1));
      return (
        <View
          key={i}
          style={{ position: "absolute", left: ARC + ARC * Math.cos(angle), top: ARC - ARC * Math.sin(angle) }}
        >
          <Day n={i + 1} done={i < done} />
        </View>
      );
    })}
  </View>
);

export const WeekSheet: React.FC<
  Props & { visible: boolean; onClose: () => void; onDismissed: () => void }
> = ({ call, visible, onClose, onDismissed, onPractise, onTake, onPickAnother }) => {
  const view = weekCardView(call);
  const open = view.kind === "open";
  const days = view.sheetDays;
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onDismissed={onDismissed}
      art={
        <View style={[styles.phone, !days && styles.phoneAlone]}>
          <LitPhone size={PHONE} glow={520} open={open} amount={days ? days.done / days.needed : 0} />
        </View>
      }
    >
      <View style={styles.body}>
        {days ? <DayArc done={days.done} needed={days.needed} /> : <View style={styles.alone} />}
        <View style={styles.words}>
          <Text variant="eyebrow" color="accent">
            {view.title.toUpperCase()}
          </Text>
          {view.situation ? (
            <Text variant="h1" center>
              {view.situation}
            </Text>
          ) : null}
          <Text variant="body" color="secondary" center>
            {view.body}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button
            label={view.action === "take" ? "Take the call" : "Practise now"}
            onPress={view.action === "take" ? onTake : onPractise}
          />
          {view.action === "take" ? (
            <Button label="Pick another situation" variant="secondary" onPress={onPickAnother} />
          ) : null}
        </View>
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  body: { gap: spacing["2xl"], paddingVertical: spacing.lg },
  bold: { fontFamily: fonts.bold },
  arc: { width: 2 * ARC + DAY, height: ARC + DAY / 2 + PHONE / 2, alignSelf: "center" },
  day: { width: DAY, height: DAY },
  dayFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  // The phone's middle sits on the arc's own centre.
  phone: { position: "absolute", alignSelf: "center", top: ABOVE_DAYS + ARC + DAY / 2 - PHONE / 2 },
  // No days: the phone stands at the top by itself.
  phoneAlone: { top: ABOVE_DAYS },
  alone: { height: PHONE },
  words: { alignItems: "center", gap: spacing.sm },
  actions: { gap: spacing.md },
});
