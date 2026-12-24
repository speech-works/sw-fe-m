import React, { useEffect, useRef } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { Button, Sheet, Text, duration, easing, spacing } from "../design-system";
import { PropsOnly } from "./Pip/PipMomentSpot";
import type { PipMomentSpotHandle } from "./Pip/PipMomentSpot";
import { closeNotificationAsk, useNotificationAskStore } from "../util/functions/notificationAsk";

/** How long the "No problem" line stays before the sheet closes by itself. A tap closes it sooner. */
const NOT_NOW_MS = 3000;

/** How much of the freed space the bell takes. The rest stays as air around it. */
const BELL_FILL = 0.9;

/** The bell sits a little low, close to its words, so the two read as one group. */
const BELL_LOW = 0.62;

/**
 * The in-app notification ask (P24), mounted once at the root. It opens when askNotificationsNicely() is called.
 * The polite bell alone (no Pip: founder 2026-11-28); the words are under the bell so nothing covers them.
 * "Allow" hands back to the caller, which then shows the phone's dialog. "Not now" never reaches the OS: the bell dozes,
 * the line says where to turn reminders on later, and the sheet closes after a few seconds or on a tap.
 */
const NotificationAsk: React.FC = () => {
  const open = useNotificationAskStore((s) => s.open);
  const answer = useNotificationAskStore((s) => s.answer);
  const setHostMounted = useNotificationAskStore((s) => s.setHostMounted);
  const [declined, setDeclined] = React.useState(false);
  // The reply keeps the height of the question. A shorter sheet uncovers the panel
  // behind it, and the two look like one sheet with its bar in the middle.
  const [askHeight, setAskHeight] = React.useState(0);
  const [replyHeight, setReplyHeight] = React.useState(0);
  const reducedMotion = useReducedMotion();
  const grow = useSharedValue(0);
  const spot = useRef<PipMomentSpotHandle>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { width } = useWindowDimensions();
  const pipSize = Math.round(Math.min(width * 0.32, 150));

  useEffect(() => {
    setHostMounted(true);
    return () => setHostMounted(false);
  }, [setHostMounted]);
  useEffect(() => {
    if (open) setDeclined(false);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [open]);

  // The buttons are gone, so the sleeping bell grows into their space.
  const spare = declined && replyHeight ? Math.max(0, askHeight - replyHeight) : 0;
  useEffect(() => {
    grow.value = reducedMotion ? spare : withTiming(spare, { duration: duration.reveal, easing: easing.out });
  }, [spare, reducedMotion, grow]);
  const bellStyle = useAnimatedStyle(() => ({
    paddingTop: grow.value * BELL_LOW,
    paddingBottom: grow.value * (1 - BELL_LOW),
    transform: [{ scale: 1 + (BELL_FILL * grow.value) / pipSize }],
  }));

  const close = () => {
    if (timer.current) clearTimeout(timer.current);
    closeNotificationAsk();
  };
  const notNow = () => {
    setDeclined(true);
    answer(false);
    void spot.current?.play("not-now");
    timer.current = setTimeout(close, NOT_NOW_MS);
  };
  // A swipe-down or backdrop tap counts as "Not now" while still asking.
  const dismiss = () => (declined ? close() : (answer(false), close()));

  return (
    <Sheet visible={open} onClose={dismiss} exclusive>
      <Pressable disabled={!declined} onPress={close}>
        <View style={styles.body}>
          {/* the polite bell alone, no Pip (founder 2026-11-28) */}
          <Animated.View style={[styles.bell, bellStyle]}>
            <PropsOnly spotRef={spot} moment="permission-ask" variant="ask" size={pipSize} delay={250} hold />
          </Animated.View>
          {declined ? (
            <View style={styles.reply} onLayout={(e) => setReplyHeight(e.nativeEvent.layout.height)}>
              <Text variant="h2" center>No problem</Text>
              <Text variant="body" color="secondary" center>You can turn reminders on in Settings.</Text>
            </View>
          ) : (
            <View style={styles.ask} onLayout={(e) => setAskHeight(e.nativeEvent.layout.height)}>
              <Text variant="h2" center>Can we remind you to practice?</Text>
              <View style={styles.actions}>
                <Button label="Allow" variant="primary" onPress={() => answer(true)} />
                <Button label="Not now" variant="secondary" onPress={notNow} />
              </View>
            </View>
          )}
        </View>
      </Pressable>
    </Sheet>
  );
};

export default NotificationAsk;

const styles = StyleSheet.create({
  body: { alignItems: "center", paddingTop: spacing.sm, gap: spacing.md },
  bell: { alignItems: "center" },
  reply: { width: "100%", gap: spacing.xs },
  ask: { width: "100%", gap: spacing.md },
  actions: { width: "100%", gap: spacing.sm, marginTop: spacing.xs },
});
