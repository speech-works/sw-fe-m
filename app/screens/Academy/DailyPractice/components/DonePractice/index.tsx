import { returnToProgramDay } from "../../../../../util/packs/returnToProgramDay";
import { useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusBar, StyleSheet, View } from "react-native";

import type { MomentFxId } from "../../../../../components/Pip/fx/momentFx";
import { FxFront, FxFrontHost } from "../../../../../components/Pip/fx/FxPortal";
import ScreenView from "../../../../../components/ScreenView";
import { ROUTE_NAMES } from "../../../../../constants/routes";
import {
  useTheme,
  spacing,
  Text,
  Button,
  icons,
  size,
  type IconName,
  SchemeStatusBar,
} from "../../../../../design-system";
import Reminder from "../Reminder";
import { mapPracticeToCategory } from "../../../../../constants/reminderTemplates";
import { getMyBuddy } from "../../../../../api/buddies";
import { useInboxStore } from "../../../../../stores/inbox";
import { PracticeActivityContentType } from "../../../../../api/practiceActivities/types";
import { activityKindFromContentType } from "../../../../../util/functions/post";
import { useMotion } from "../../../../../design-system/useMotion";
import { useCompletionCelebration } from "./useCompletionCelebration";
import { donePracticeHeadline } from "./doneTitle";
import { doneActions } from "./doneActions";
import { DoneStage, type DoneStageHandle } from "./DoneStage";
import { useReminderStore } from "../../../../../stores/reminders";
import { isSpentOneTime } from "../../../../../stores/reminders/normalizeDate";
import { LevelUpTakeover } from "./LevelUpTakeover";
import MembershipDock from "../../../../../components/MembershipDock";

interface DonePracticeProps {
  practiceName?: string;
  onDone?: () => void;
  isAborted?: boolean;
  from?: "HOME" | "EXPLORE" | "MOOD_CHECK";
  /** The completed activity — enables sharing it as a card-post (when paired). */
  activityId?: string;
  contentType?: PracticeActivityContentType;
  accentColor?: string;
  onAccentColor?: string;
  /**
   * Finished inside a program day. The day is not over, so nothing here may
   * lead out of it: no buddy invite (it opens Community) and no membership
   * offer. "Done" still returns to the day through `onDone`.
   */
  inProgram?: boolean;
}

const DonePractice = ({
  practiceName = "practice",
  onDone,
  isAborted = false,
  from,
  activityId,
  contentType,
  accentColor,
  onAccentColor,
  inProgram: inProgramProp = false,
}: DonePracticeProps) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  // Inside a program the finish screen only leads back to the day. Every
  // practice screen opened from a program day carries packContext in its
  // route, so this covers screens that do not pass the prop as well.
  const route = useRoute<any>();
  const inProgram = inProgramProp || !!route.params?.packContext?.packId;
  /** Whether this screen is the one the user is looking at. The takeover is
   *  gated on it so a celebration can NEVER surface over another screen — the
   *  pack `onDone` fallback (`navigate("PackModule")`) leaves DonePractice
   *  mounted but unfocused, and a late-firing arm timer would otherwise pop the
   *  modal on top of PackModule. Focus is an event, so this holds for every exit
   *  path — present and future — without per-button timer bookkeeping. */
  const isFocused = useIsFocused();
  // The inbox store is the source of truth for "do I have a buddy". This screen
  // used to keep its own independently-fetched copy, which meant blocking
  // someone in Community left this showing "Share with your buddy" — pointing
  // at the person just blocked. Fetch only to FILL the store when it hasn't
  // been determined yet, and write the answer back so there is one value.
  const storeHasBuddy = useInboxStore((s) => s.hasBuddy);
  const [fetchedHasBuddy, setFetchedHasBuddy] = useState<boolean | null>(null);
  const hasBuddy = storeHasBuddy ?? fetchedHasBuddy;
  const [hasShared, setHasShared] = useState(false);
  const pageColor = accentColor ?? colors.background.canvas;

  // "Step done" and no confetti inside a program; see doneTitle.ts.
  const headline = donePracticeHeadline({ isAborted, inProgram });
  const { reduced } = useMotion();
  // A step inside a program is a statement, not a celebration (see doneTitle.ts): the avatar only comes up.
  const moment: MomentFxId | null = isAborted ? "practice-ended-early" : headline.confetti ? "practice-done" : null;
  const stage = useRef<DoneStageHandle>(null);
  const pipDoneOnce = useRef(false);
  const levelPlayed = useRef(false);

  // Routine completions stay a plain warm screen (they happen many times a
  // day). Only a real level-up — rare, genuinely exciting — earns a moment.
  // `activityId` binds the celebration to THIS completion's snapshot.
  const celebration = useCompletionCelebration({ enabled: !isAborted, activityId });
  const [showTakeover, setShowTakeover] = useState(false);
  // Every level plays the same way: Pip's level moment on this page after the done moment, and the takeover card.
  const { leveledUp } = celebration;
  const leveledUpRef = useRef(leveledUp);
  leveledUpRef.current = leveledUp;
  const playLevel = useCallback(() => {
    if (levelPlayed.current || !isFocused) return;
    levelPlayed.current = true;
    void stage.current?.play("level-up");
  }, [isFocused]);
  useEffect(() => {
    if (leveledUp && pipDoneOnce.current) playLevel();
  }, [leveledUp, playLevel]);
  // The done moment ends: a level that is already known follows it. One that arrives later plays when it arrives.
  const onStageReady = useCallback(async () => {
    if (moment) await stage.current?.play(moment);
    pipDoneOnce.current = true;
    if (leveledUpRef.current) playLevel();
  }, [moment, playLevel]);
  const takeoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The takeover is a once-per-screen moment: never re-arm after it has been
   *  shown (otherwise an OS reduce-motion toggle re-runs the effect and the
   *  celebration re-appears after the user dismissed it). */
  const armedRef = useRef(false);

  const dismissTakeover = useCallback(() => {
    if (takeoverTimer.current) {
      clearTimeout(takeoverTimer.current);
      takeoverTimer.current = null;
    }
    setShowTakeover(false);
  }, []);

  /** Leaving the screen still clears the pending timer eagerly — the focus gate
   *  below is the real guarantee, this is just tidiness (no orphan timer). */
  const leaveScreen = useCallback(
    (go: () => void) => {
      dismissTakeover();
      go();
    },
    [dismissTakeover],
  );

  // Arm the level-up takeover a beat after the success screen settles; reduced
  // motion arms it sooner. Navigating away before it arms simply loses it —
  // Home shows the new level.
  useEffect(() => {
    if (celebration.leveledUp && !armedRef.current) {
      armedRef.current = true;
      takeoverTimer.current = setTimeout(
        () => setShowTakeover(true),
        reduced ? 400 : 900,
      );
    }
    return () => {
      if (takeoverTimer.current) clearTimeout(takeoverTimer.current);
    };
  }, [celebration.leveledUp, reduced]);

  // Blur (the screen stops being focused — e.g. the pack fallback navigates to
  // PackModule over this still-mounted screen) cancels a pending arm. This is
  // the evented cleanup: a navigation event, not a per-exit-button call, so it
  // covers every way off the screen. Rendering is also gated on `isFocused`, so
  // even a timer that already fired can't surface the modal off-screen.
  useEffect(() => {
    const unsub = navigation.addListener("blur", () => {
      if (takeoverTimer.current) {
        clearTimeout(takeoverTimer.current);
        takeoverTimer.current = null;
      }
    });
    return unsub;
  }, [navigation]);

  useEffect(() => {
    if (isAborted) return;
    if (storeHasBuddy !== null) return; // store already knows — don't refetch
    getMyBuddy()
      .then((s) => {
        const v = s.link?.status === "active";
        setFetchedHasBuddy(v);
        useInboxStore.getState().setHasBuddy(v);
      })
      .catch(() => setFetchedHasBuddy(false)); // not known: offer the invite
  }, [isAborted, storeHasBuddy]);

  const hasReminder = useReminderStore((s) =>
    s.reminders.some((r) => r.active && !isSpentOneTime(r, Date.now())),
  );
  const { main, extras } = doneActions({
    isAborted,
    inProgram,
    fromMoodCheck: from === "MOOD_CHECK",
    hasOnDone: !!onDone,
    hasBuddy,
    canShare: !!activityId,
    hasShared,
    hasReminder,
  });

  const goExplore = () =>
    leaveScreen(() =>
      navigation.navigate("Root", {
        screen: ROUTE_NAMES.EXPLORE,
        params: { screen: "Explore", params: { scrollToJumpIn: true } },
      }),
    );
  const mainButton: Record<string, { label: string; icon?: IconName; go: () => void }> = {
    explore: { label: "Explore more", icon: icons.explore, go: goExplore },
    home: {
      label: "Back to home",
      icon: icons.home,
      go: () => leaveScreen(() => navigation.navigate("Root", { screen: ROUTE_NAMES.HOME })),
    },
    done: { label: "Done", icon: icons.success, go: () => leaveScreen(() => onDone?.()) },
    // A caller that forgot onDone still lands on the day.
    day: {
      label: "Back to the day",
      go: () => leaveScreen(onDone ?? (() => returnToProgramDay(navigation, route.params?.packContext))),
    },
  };
  const first = mainButton[main];

  return (
    <FxFront>
      <ScreenView style={styles.screen}>
        {accentColor ? (
          <StatusBar barStyle="dark-content" backgroundColor={pageColor} />
        ) : (
          <SchemeStatusBar />
        )}

        <DoneStage
          ref={stage}
          pageColor={pageColor}
          onReady={onStageReady}
          /* The membership offer, after something went well. It decides for
             itself whether to appear (member, payments off, asked this week).
             It stays away after a session that ended early, inside a program,
             and while the level card is up. */
          top={
            !isAborted && !showTakeover && !inProgram ? (
              <View style={styles.offer}>
                <MembershipDock />
              </View>
            ) : null
          }
        >
          <View style={styles.words}>
            <Text variant="h1" color="primary" center accessibilityRole="header">
              {headline.title}
            </Text>
            {/* Only an early end has a sentence: it names the way back. A
                finished practice needs none, and never a running count. */}
            {isAborted ? (
              <Text variant="body" color="secondary" center>
                {`Every effort is a step forward. You can always return to your ${practiceName} when you feel ready.`}
              </Text>
            ) : null}
          </View>

          <View style={styles.actions}>
            <Button label={first.label} leftIcon={first.icon} onPress={first.go} />
            {extras.map((action) => {
              if (action === "wait") return <View key="buddy" style={styles.wait} />;
              if (action === "explore")
                return <Button key={action} variant="secondary" label="Explore more" leftIcon={icons.explore} onPress={goExplore} />;
              if (action === "invite")
                return (
                  <Button
                    key="buddy"
                    variant="secondary"
                    label="Invite a practice buddy"
                    leftIcon={icons.addPerson}
                    onPress={() => navigation.navigate("Root", { screen: ROUTE_NAMES.COMMUNITY })}
                  />
                );
              if (action === "share")
                return (
                  <Button
                    key="buddy"
                    variant="secondary"
                    label="Share this session"
                    leftIcon={icons.share}
                    onPress={() =>
                      navigation.navigate("PracticeComposer", {
                        activityId,
                        activityKind: activityKindFromContentType(contentType),
                        activityName: practiceName,
                        accentColor,
                        onAccentColor,
                        onShared: () => setHasShared(true),
                      })
                    }
                  />
                );
              return null;
            })}
            {/* Mounted even with no button: its sheet closes and says "saved"
                after the reminder exists, when the button is already gone. */}
            {from !== "MOOD_CHECK" && !inProgram ? (
              <Reminder
                suggestedCategory={mapPracticeToCategory(practiceName)}
                renderTrigger={(onOpen) =>
                  extras.includes("reminder") ? (
                    <Button variant="secondary" label="Set reminder" leftIcon={icons.reminder} onPress={onOpen} />
                  ) : null
                }
              />
            ) : null}
          </View>
        </DoneStage>

        {/* Level-up celebration: exclusive AnimatedModal, defers while any other
            native modal (e.g. the Reminder sheet) is up. */}
        <LevelUpTakeover
          visible={showTakeover && isFocused}
          newLevel={celebration.newLevel}
          onClose={dismissTakeover}
        />
        {/* The avatar's props act over the sheet, not under it. */}
        <FxFrontHost />
      </ScreenView>
    </FxFront>
  );
};

export default DonePractice;

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 0, paddingTop: 0 },
  offer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  words: { alignItems: "center", gap: spacing.md },
  actions: { gap: spacing.md },
  /** The place of a button that is not known yet. */
  wait: { height: size.row - spacing.lg },
});
