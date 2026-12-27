import { returnToProgramDay } from "../../../../../util/packs/returnToProgramDay";
import { useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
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
  ChoiceList,
  TextLink,
  icons,
  size,
  type IconName,
  SchemeStatusBar,
} from "../../../../../design-system";
import Reminder from "../Reminder";
import { MOMENTS, START_KEYS, type Moment } from "../../../../../constants/startQuestions";
import { useStartAskedStore } from "../../../../../stores/startAsked";
import { useUnsentPracticesStore } from "../../../../../stores/unsentPractices";
import { sendLateAnswers } from "../../../../../util/functions/sendLateAnswers";
import { StepBox } from "./StepBox";
import { phoneTime, setDailyReminder } from "./setDailyReminder";
import { mapPracticeToCategory } from "../../../../../constants/reminderTemplates";
import { getMyBuddy } from "../../../../../api/buddies";
import { useInboxStore } from "../../../../../stores/inbox";
import { PracticeActivityContentType } from "../../../../../api/practiceActivities/types";
import { activityKindFromContentType } from "../../../../../util/functions/post";
import { useCompletionCelebration } from "./useCompletionCelebration";
import { donePracticeHeadline } from "./doneTitle";
import { doneActions, openedByThis } from "./doneActions";
import { DoneStage, type DoneStageHandle } from "./DoneStage";
import { useReminderStore } from "../../../../../stores/reminders";
import { isSpentOneTime } from "../../../../../stores/reminders/normalizeDate";
import { LevelUpTakeover } from "./LevelUpTakeover";
import { useCelebrationStore } from "../../../../../stores/celebration";
import { useFriendsStore } from "../../../../../stores/friends";
import { NextFriendLead } from "../../../../../components/Friends/FriendLeads";
import { getWeeklyCall } from "../../../../../api/weeklyCall";
import { runIntent } from "../../../../Home/components/IdentityBlock/PriorityCard/intents";
import { goHome, openTab } from "../../../../../util/functions/navigation";

interface DonePracticeProps {
  practiceName?: string;
  onDone?: () => void;
  isAborted?: boolean;
  from?: "HOME" | "EXPLORE" | "MOOD_CHECK";
  /** The completed activity — enables sharing it as a card-post (when paired). */
  activityId?: string;
  /** The finished practice, where it cannot be shared (`activityId` also offers sharing). */
  completedId?: string;
  contentType?: PracticeActivityContentType;
  accentColor?: string;
  onAccentColor?: string;
  /**
   * Finished inside a program day. The day is not over, so nothing here may
   * lead out of it: no buddy invite (it opens Community). "Done" still returns to the day through `onDone`.
   */
  inProgram?: boolean;
}

const LEVEL_CARD_LATEST_MS = 9000;
/** The picked row is seen before the sheet goes on. */
const ANSWER_SHOWN_MS = 280;

const DonePractice = ({
  practiceName = "practice",
  onDone,
  isAborted = false,
  from,
  activityId,
  completedId,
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
  // A step inside a program is a statement, not a celebration (see doneTitle.ts): the avatar only comes up.
  const moment: MomentFxId | null = isAborted ? "practice-ended-early" : headline.confetti ? "practice-done" : null;
  const stage = useRef<DoneStageHandle>(null);

  // Routine completions stay a plain warm screen (they happen many times a
  // day). Only a real level-up — rare, genuinely exciting — earns a moment.
  // `activityId` binds the celebration to THIS completion's snapshot.
  const celebration = useCompletionCelebration({ enabled: !isAborted, activityId });
  // With the friends game on, no level is shown anywhere.
  const friendsOn = useFriendsStore((s) => s.on);
  const leveledUp = celebration.leveledUp && !friendsOn;
  const [levelCard, setLevelCard] = useState<"waiting" | "open" | "closed" | "left">("waiting");

  /**
   * ONE THING AT A TIME (founder, 23 Dec 2026: "animation is not hidden by
   * modal"). The avatar's moment plays to its end, then the level's moment, and
   * only then the level card opens over them. It used to open on a timer, in the
   * middle of both.
   *   level known when he is up   only the level's moment, then the card
   *   level known later           the running moment ends first
   * Someone who leaves before the card loses only the card: Home shows the level.
   */
  const live = useRef({ leveledUp, isFocused, here: true });
  live.current.leveledUp = leveledUp;
  live.current.isFocused = isFocused;
  useEffect(() => {
    const now = live.current;
    now.here = true;
    return () => {
      now.here = false;
    };
  }, []);
  const resting = useRef(false);
  const levelStarted = useRef(false);
  const playLevel = useCallback(async () => {
    if (levelStarted.current || !live.current.isFocused) return;
    levelStarted.current = true;
    // A moment that cannot play must never cost them the card.
    await stage.current?.play("level-up").catch(() => undefined);
    if (live.current.here && live.current.isFocused) setLevelCard((c) => (c === "waiting" ? "open" : c));
  }, []);
  const onStageReady = useCallback(async () => {
    if (moment && !live.current.leveledUp) await stage.current?.play(moment).catch(() => undefined);
    resting.current = true;
    if (live.current.leveledUp) void playLevel();
  }, [moment, playLevel]);
  useEffect(() => {
    if (leveledUp && resting.current) void playLevel();
  }, [leveledUp, playLevel]);
  // Longer than both moments together: if the avatar could not play (no room for him), the card still comes.
  useEffect(() => {
    if (!leveledUp) return;
    const t = setTimeout(() => {
      if (live.current.isFocused) setLevelCard((c) => (c === "waiting" ? "open" : c));
    }, LEVEL_CARD_LATEST_MS);
    return () => clearTimeout(t);
  }, [leveledUp]);

  /** Every way off this screen: the card never opens over the next one. */
  const leaveScreen = useCallback((go: () => void) => {
    setLevelCard("left");
    go();
  }, []);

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
  const doneId = activityId ?? completedId;
  /** Finished without internet and still on the phone. The line goes when it is sent. */
  const unsent = useUnsentPracticesStore((s) => !!doneId && doneId in s.unsent);
  const openedCall = useCelebrationStore(
    (s) => openedByThis(s.callOpenedBy, doneId),
  );
  // The situation Home suggests. Without it the call screen picks one itself.
  const callSituation = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!openedCall) return;
    getWeeklyCall()
      .then((call) => {
        callSituation.current = call.situation?.practiceId;
      })
      .catch(() => undefined);
  }, [openedCall]);
  const { main, extras } = doneActions({
    isAborted,
    inProgram,
    fromMoodCheck: from === "MOOD_CHECK",
    hasOnDone: !!onDone,
    hasBuddy,
    canShare: !!activityId,
    hasShared,
    hasReminder,
    openedCall,
  });

  /**
   * WHEN WILL YOU PRACTISE? Asked once, after the first practice they finish on
   * their own, and the answer sets the daily reminder. Decided as the screen
   * opens, so the sheet never changes under someone's finger.
   */
  const [asking, setAsking] = useState(
    () =>
      !isAborted &&
      !inProgram &&
      from !== "MOOD_CHECK" &&
      !hasReminder &&
      !openedCall &&
      // One thing at a time: without internet, asked after the next practice.
      !unsent &&
      useStartAskedStore.persist.hasHydrated() &&
      !useStartAskedStore.getState().moment,
  );
  const askedHere = useRef(asking).current;
  const [practiceMoment, setPracticeMoment] = useState<Moment | null>(null);
  const answerMoment = (key: Moment | null) => {
    if (practiceMoment) return;
    useStartAskedStore.getState().markAsked("moment");
    if (!key) return setAsking(false);
    setPracticeMoment(key);
    void stage.current?.react();
    useStartAskedStore.getState().keepUnsent(START_KEYS.MOMENT, key);
    void sendLateAnswers();
    setTimeout(() => live.current.here && setAsking(false), ANSWER_SHOWN_MS);
  };
  // The phone's permission question waits until the new level has had its card.
  const reminderAsked = useRef(false);
  useEffect(() => {
    if (!practiceMoment || asking || reminderAsked.current) return;
    if (leveledUp && levelCard !== "closed" && levelCard !== "left") return;
    reminderAsked.current = true;
    void setDailyReminder(practiceMoment);
  }, [practiceMoment, asking, leveledUp, levelCard]);

  const goExplore = () =>
    leaveScreen(() =>
      openTab(ROUTE_NAMES.EXPLORE, { screen: "Explore", params: { scrollToJumpIn: true } }),
    );
  const leaveForHome = () => leaveScreen(goHome);
  const mainButton: Record<string, { label: string; icon?: IconName; go: () => void }> = {
    call: {
      label: "Take your free call",
      icon: icons.call,
      go: () =>
        leaveScreen(() => void runIntent("WEEKLY_CALL", navigation, { ...(callSituation.current ? { scenarioId: callSituation.current } : {}), from: "HOME" })),
    },
    explore: { label: "Explore more", icon: icons.explore, go: goExplore },
    home: {
      label: "Back to home",
      icon: icons.home,
      go: leaveForHome,
    },
    done: { label: "Done", icon: icons.success, go: () => leaveScreen(() => onDone?.()) },
    // A caller that forgot onDone still lands on the day.
    day: {
      label: "Back to the day",
      go: () => leaveScreen(onDone ?? (() => returnToProgramDay(navigation, route.params?.packContext))),
    },
  };
  const first = mainButton[main];
  // Only the sheet that asked has steps; every other ending stays as it was.
  const Steps = askedHere ? StepBox : Fragment;
  const steps = askedHere ? { step: asking ? "ask" : "done" } : {};

  return (
    <FxFront>
      <ScreenView style={styles.screen}>
        {/* Only while on screen: it stays mounted under the call and behind Home,
            and its dark clock would be unreadable there. */}
        {accentColor && isFocused ? (
          <StatusBar barStyle="dark-content" backgroundColor={pageColor} />
        ) : (
          <SchemeStatusBar />
        )}

        <DoneStage
          ref={stage}
          pageColor={pageColor}
          onReady={onStageReady}
        >
          <Steps {...(steps as { step: string })}>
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
            ) : unsent ? (
              <Text variant="body" color="secondary" center>
                No internet. Your practice is saved. Connect today so it counts for today.
              </Text>
            ) : null}
          </View>

          {asking ? (
            <View style={styles.actions}>
              <Text variant="h3" color="primary" center>
                After which moment will you practice?
              </Text>
              <ChoiceList
                options={MOMENTS.map((m) => ({ key: m.key, label: m.label, hint: phoneTime(m.time) }))}
                selected={practiceMoment ? [practiceMoment] : []}
                onToggle={(key) => answerMoment(key as Moment)}
              />
              <TextLink label="Not now" onPress={() => answerMoment(null)} />
            </View>
          ) : (
          <View style={styles.actions}>
            {isAborted || inProgram ? null : (
              // Home holds the list of small tasks, so that is where a "2 more to go" leads.
              <NextFriendLead go={(then) => leaveScreen(() => { goHome(); then(); })} />
            )}
            <Button label={first.label} leftIcon={first.icon} onPress={first.go} />
            {extras.map((action) => {
              if (action === "wait") return <View key="buddy" style={styles.wait} />;
              if (action === "explore")
                return <Button key={action} variant="secondary" label="Explore more" leftIcon={icons.explore} onPress={goExplore} />;
              if (action === "home")
                return <Button key={action} variant="secondary" label="Back to home" leftIcon={icons.home} onPress={leaveForHome} />;
              if (action === "invite")
                return (
                  <Button
                    key="buddy"
                    variant="secondary"
                    label="Invite a practice buddy"
                    leftIcon={icons.addPerson}
                    onPress={() => openTab(ROUTE_NAMES.COMMUNITY)}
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
          )}
          </Steps>
        </DoneStage>

        {/* Level-up celebration: exclusive AnimatedModal, defers while any other
            native modal (e.g. the Reminder sheet) is up. */}
        <LevelUpTakeover
          visible={levelCard === "open" && isFocused}
          newLevel={celebration.newLevel}
          onClose={() => setLevelCard("closed")}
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
