import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GiftScene, STAGE, useGift } from "../../components/Friends/GiftScene";
import { Rings, Shade, openProgramOf } from "../../components/Friends/pieces";
import PressableScale from "../../components/PressableScale";
import type { PipHandle } from "../../components/Pip/Pip";
import { FRIENDS } from "../../friends/friends";
import { isFinished, type Beat } from "../../friends/game";
import { Button, IconButton, Text, easing, haptics, icons, mix, radius, space, spacing, useControlFill, useTheme } from "../../design-system";
import { useFriendsStore, useHardDay } from "../../stores/friends";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import { track } from "../../util/analytics/postHog";
import { StepBox } from "../Academy/DailyPractice/components/DonePractice/StepBox";

type Step = "ask" | "say" | "answer" | "gift" | "offer";
const OWN = 2;
/** The picked row is seen before the sheet goes on. */
const PICK_SHOWN_MS = 260;
/** Room for the tallest step (a question and three rows), so the friend keeps one size. */
const TALLEST = 372;

/**
 * A friend is here: a short talk you say out loud, then (the first time) their
 * charm, then one question about their program. Only a tap moves it on. Nothing
 * listens and nothing is scored.
 */
export function FriendVisit({ beat, onClose }: { beat: Beat; onClose: () => void }) {
  const { colors } = useTheme();
  const rowFill = useControlFill();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const still = useReducedMotion();
  const friend = FRIENDS[beat.friend];
  const ground = colors.accent[friend.tint];
  const hardDay = useHardDay();

  const [turn, setTurn] = useState(0);
  const [step, setStep] = useState<Step>("ask");
  const [picked, setPicked] = useState<number | null>(null);
  const [area, setArea] = useState(0);
  const who = useRef<PipHandle>(null);
  const now = beat.turns[turn];
  const last = turn === beat.turns.length - 1;

  // Asleep until the last day of the program, unless that day was already reached.
  const [asleep] = useState(() => !!friend.program && !isFinished(useFriendsStore.getState(), friend.id));
  // Decided before the gift, so the question cannot appear or vanish on the way.
  const offers = useRef(false);
  const gift = useGift(who, asleep, still);
  const scale = Math.min(width / STAGE.w, Math.max(0.5, (height - inset.top - inset.bottom - TALLEST) / STAGE.friend), 1.25);

  // In shadow for a moment, then you see who it is.
  const shadow = useSharedValue(beat.meeting ? 1 : 0);
  useEffect(() => {
    shadow.value = withDelay(500, withTiming(0, { duration: still ? 0 : 700, easing: easing.inOut }));
    return () => cancelAnimation(shadow);
  }, [shadow, still]);
  const shadowStyle = useAnimatedStyle(() => ({ opacity: shadow.value }));

  const heading =
    step === "ask"
      ? now.says
      : step === "say"
        ? picked === OWN
          ? "Say it your own way"
          : now.lines[picked ?? 0][0]
        : step === "answer"
          ? picked === OWN
            ? now.own
            : now.lines[picked ?? 0][1]
          : step === "offer"
            ? `Keep going with ${friend.name}?`
            : "";
  useEffect(() => {
    if (heading) AccessibilityInfo.announceForAccessibility(heading);
  }, [heading, step]);

  const pick = (i: number) => {
    if (picked !== null) return;
    haptics.light();
    setPicked(i);
    setTimeout(() => {
      setStep("say");
      who.current?.face("listening");
    }, PICK_SHOWN_MS);
  };
  const said = () => {
    setStep("answer");
    void who.current?.perform([{ at: 0, face: turn % 2 ? "warm" : "smile" }, { at: 80, body: "nod" }]);
  };
  const finish = () => useFriendsStore.getState().finishTalk(beat);
  const next = () => {
    if (!last) {
      setPicked(null);
      setTurn(turn + 1);
      setStep("ask");
      who.current?.face("smile");
      return;
    }
    if (!beat.meeting) {
      finish();
      return onClose();
    }
    const { programs, quiet } = useFriendsStore.getState();
    offers.current = !!friend.program && !programs[friend.program.catalogKey]?.owned && !quiet && !hardDay;
    // The gift is theirs as soon as it is held out, even if the app is closed now.
    finish();
    setStep("gift");
    gift.play();
  };
  const keep = () => {
    if (!offers.current) return onClose();
    gift.putAway();
    setStep("offer");
  };
  const answer = (opened: boolean) => {
    track(ANALYTICS_EVENTS.FRIEND_OFFER_ANSWERED, { friend: friend.id, opened });
    onClose();
    if (opened) openProgramOf(friend, useFriendsStore.getState().programs[friend.program!.catalogKey]?.packId, "talk");
  };

  const rows = now ? [...now.lines.map(([line]) => line), "Say it my own way"] : [];
  const words = (title: string, under?: string) => (
    <View style={styles.words}>
      <Text variant={step === "gift" || step === "offer" ? "h1" : "h2"} center accessibilityRole="header">
        {title}
      </Text>
      {under ? (
        <Text variant="body" color="secondary" center>
          {under}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: ground }]}>
      <StatusBar barStyle="dark-content" />
      <Pressable
        style={styles.stage}
        onLayout={(e) => setArea(e.nativeEvent.layout.height)}
        onPress={step === "gift" ? gift.skip : undefined}
        accessible={false}
      >
        <Rings color={ground} width={width} middle={area / 2} />
        <GiftScene ref={who} friend={friend} ground={ground} scale={scale} area={area} width={width} gift={gift} held={step === "gift" || step === "offer"}>
          <Animated.View pointerEvents="none" style={[styles.shade, shadowStyle]}>
            <Shade look={friend.look} size={STAGE.shade} color={mix(ground, colors.background.canvas, 0.55)} />
          </Animated.View>
        </GiftScene>
      </Pressable>

      <View style={[styles.panel, { backgroundColor: colors.background.canvas, maxHeight: height * 0.62 }]}>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={[styles.inside, { paddingBottom: inset.bottom + spacing.lg }]}>
          <StepBox step={`${turn}${step}${step === "gift" && gift.given ? "given" : ""}`}>
            {step === "ask" ? (
              <>
                {words(heading)}
                <View style={styles.rows}>
                  {rows.map((line, i) => (
                    <PressableScale
                      key={line}
                      onPress={() => pick(i)}
                      accessibilityRole="button"
                      style={[styles.row, { backgroundColor: rowFill, borderColor: picked === i ? colors.action.primary : colors.border.default }]}
                    >
                      <Text variant="title" color={i === OWN ? "accent" : "primary"}>
                        {line}
                      </Text>
                    </PressableScale>
                  ))}
                </View>
              </>
            ) : step === "say" ? (
              <>
                {words(heading, picked === OWN ? undefined : "Say it out loud")}
                <Button label="I said it" leftIcon={icons.success} onPress={said} />
              </>
            ) : step === "answer" ? (
              <>
                {words(heading)}
                <Button label={last && !beat.meeting ? "Done" : "Next"} rightIcon={last && !beat.meeting ? undefined : icons.forward} onPress={next} />
              </>
            ) : step === "gift" ? (
              gift.given ? (
                <>
                  {asleep
                    ? words(`${friend.charm.name} is yours`, `It wakes up on your last day with ${friend.name}`)
                    : words(friend.charm.words, `${friend.charm.name} is yours`)}
                  <Button label="Keep it" onPress={keep} />
                </>
              ) : (
                <View style={styles.hello}>{words(`${friend.name} has a gift for you`, friend.charm.story)}</View>
              )
            ) : (
              <>
                {words(heading, friend.program?.line)}
                <View style={styles.rows}>
                  <Button label={`See ${friend.his} program`} rightIcon={icons.forward} onPress={() => answer(true)} />
                  <Button label="Not now" variant="secondary" onPress={() => answer(false)} />
                </View>
              </>
            )}
          </StepBox>
        </ScrollView>
      </View>

      {step === "gift" || step === "offer" ? null : (
        <View style={[styles.close, { top: inset.top + space.inlineGap }]}>
          <IconButton name="x" accessibilityLabel="Close" onPress={onClose} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden" },
  stage: { flex: 1 },
  shade: { position: "absolute", left: STAGE.shadeLeft, top: STAGE.shadeTop },
  panel: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, flexShrink: 0 },
  inside: { paddingHorizontal: space.screenX + spacing.xs, paddingTop: spacing["3xl"] },
  words: { gap: spacing.sm },
  hello: { minHeight: 132 },
  rows: { gap: spacing.md },
  row: { minHeight: 56, justifyContent: "center", paddingHorizontal: spacing.xl, paddingVertical: spacing.md, borderRadius: radius.card, borderWidth: 1 },
  close: { position: "absolute", left: space.screenX },
});
