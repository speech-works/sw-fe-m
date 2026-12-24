import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, BackHandler, StatusBar, StyleSheet, View } from "react-native";
import { useFocusEffect, useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import ScreenView from "../../components/ScreenView";
import { CoverBook } from "../../components/ProgramCoverArt";
import { programCoverFor } from "../../util/packs/programCover";
import {
  Button,
  ChoiceList,
  Icon,
  IconButton,
  SchemeStatusBar,
  Text,
  borderWidth,
  icons,
  radius,
  size,
  space,
  spacing,
  useTheme,
} from "../../design-system";
import {
  MOST_PLACES,
  START_QUESTIONS,
  firstCallFor,
  nextQuestion,
  programFor,
  type StartQuestion,
} from "../../constants/startQuestions";
import { useEventStore } from "../../stores/events";
import { EVENT_NAMES } from "../../stores/events/constants";
import { useOnboardingDraftStore } from "../../stores/onboardingDraft";
import { useOnboardingNudgeStore } from "../../stores/onboardingNudge";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import { track } from "../../util/analytics/postHog";
import {
  DoneStage,
  type DoneStageHandle,
} from "../Academy/DailyPractice/components/DonePractice/DoneStage";
import { StepBox } from "../Academy/DailyPractice/components/DonePractice/StepBox";

/** Small enough for the longest question, so he keeps one size through all steps. */
const PIP_MAX = 118;
/** The picked row is seen before the next question comes. */
const ANSWER_SHOWN_MS = 280;
const COVER_W = 44;
const PLAN = START_QUESTIONS.length;

/**
 * Three questions, then where they start (founder picks, 24 Dec 2026).
 *
 * Before sign-up the end leads to making an account. For an account without
 * answers (`signedIn`) it leads into the app. Either way the answers stay on
 * the phone until `replayOnboardingDraft` has sent them.
 */
const Start = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const signedIn = !!useRoute<any>().params?.signedIn;
  const isFocused = useIsFocused();
  const stage = useRef<DoneStageHandle>(null);
  const draft = useOnboardingDraftStore((s) => s.answers);
  // A send still on its way can clear the draft while this page is open. The plan keeps what it showed.
  const shown = useRef(draft);
  if (Object.keys(draft).length > 0) shown.current = draft;
  const answers = shown.current;
  const setAnswer = useOnboardingDraftStore((s) => s.setAnswer);

  // Someone who left halfway comes back to the first question without an answer.
  const [step, setStep] = useState(() => {
    const next = nextQuestion(answers);
    return next ? START_QUESTIONS.indexOf(next) : PLAN;
  });
  const question: StartQuestion | undefined = START_QUESTIONS[step];
  const heading = question?.heading ?? "Here is your start";

  useEffect(() => {
    // The step only. The answers stay on the phone.
    track(ANALYTICS_EVENTS.ONBOARDING_STEP_VIEWED, { step: step + 1 });
    AccessibilityInfo.announceForAccessibility(heading);
  }, [step, heading]);

  const moving = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (moving.current) clearTimeout(moving.current);
  }, []);

  const pickOne = (key: string) => {
    if (!question || moving.current) return;
    setAnswer(question.key, key);
    void stage.current?.react();
    moving.current = setTimeout(() => {
      moving.current = null;
      setStep((s) => s + 1);
    }, ANSWER_SHOWN_MS);
  };

  const back = useCallback(() => {
    if (moving.current) return;
    if (step > 0) return setStep(step - 1);
    if (signedIn) {
      track(ANALYTICS_EVENTS.ONBOARDING_SKIPPED, { atStep: 1 });
      return useEventStore.getState().emit(EVENT_NAMES.STOP_ONBOARDING);
    }
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace("ActOneWelcome");
  }, [navigation, signedIn, step]);

  // Android's own back button goes one question back too.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  const finish = () => {
    track(ANALYTICS_EVENTS.ONBOARDING_COMPLETED);
    useOnboardingDraftStore.getState().markCompleted();
    useOnboardingNudgeStore.getState().markCompleted();
    if (signedIn) useEventStore.getState().emit(EVENT_NAMES.STOP_ONBOARDING, { reason: "completed" });
    else navigation.navigate("Auth");
  };

  const picked = question ? answers[question.key] : undefined;
  const places = Array.isArray(picked) ? picked : [];
  const program = programFor(answers);
  const cover = program ? programCoverFor(program.catalogKey) : null;
  const row = [
    styles.item,
    { backgroundColor: colors.surface.controlOnCard, borderColor: colors.border.default },
  ];

  return (
    <ScreenView style={styles.screen}>
      {isFocused ? (
        <StatusBar barStyle="dark-content" backgroundColor={colors.action.primary} />
      ) : (
        <SchemeStatusBar />
      )}
      <DoneStage
        ref={stage}
        pageColor={colors.action.primary}
        pipMax={PIP_MAX}
        topInCorner
        top={
          <View style={styles.top}>
            <IconButton name={icons.back} onPress={back} accessibilityLabel="Go back" />
          </View>
        }
      >
        <StepBox step={String(step)}>
          <Text variant="h1" color="primary" center accessibilityRole="header">
            {heading}
          </Text>

          {question?.id === "where" ? (
            <>
              <ChoiceList
                multiple
                options={question.options.map((o) => ({
                  ...o,
                  disabled: places.length >= MOST_PLACES && !places.includes(o.key),
                }))}
                selected={places}
                onToggle={(key) =>
                  setAnswer(
                    question.key,
                    places.includes(key) ? places.filter((p) => p !== key) : [...places, key],
                  )
                }
              />
              {places.length ? (
                <Button label="Next" onPress={() => setStep(1)} />
              ) : (
                <View style={styles.hint}>
                  <Text variant="body" color="secondary" center>
                    Pick up to {MOST_PLACES}
                  </Text>
                </View>
              )}
            </>
          ) : question ? (
            <ChoiceList
              options={question.options}
              selected={typeof picked === "string" ? [picked] : []}
              onToggle={pickOne}
            />
          ) : (
            <>
              <View style={styles.items}>
                <View style={row} accessible>
                  <View style={styles.icon}>
                    <Icon name={icons.duration} size={28} color={colors.text.accent} />
                  </View>
                  <View style={styles.words}>
                    <Text variant="title" color="primary">Today’s practice</Text>
                    <Text variant="bodySm" color="secondary">Free, every day</Text>
                  </View>
                </View>
                <View style={row} accessible>
                  <View style={styles.icon}>
                    <Icon name={icons.call} size={28} color={colors.text.accent} />
                  </View>
                  <View style={styles.words}>
                    <Text variant="title" color="primary">{firstCallFor(answers)}</Text>
                    <Text variant="bodySm" color="secondary">Your first call, after 3 days of practice</Text>
                  </View>
                </View>
                {program ? (
                  <View style={row} accessible>
                    <View style={styles.icon}>
                      {cover ? <CoverBook cover={cover} width={COVER_W} radius={radius.sm} /> : null}
                    </View>
                    <View style={styles.words}>
                      <Text variant="title" color="primary">{program.title}</Text>
                      <Text variant="bodySm" color="secondary">{program.reason}</Text>
                      <Text variant="caption" color="secondary">Program, {program.days} days</Text>
                    </View>
                  </View>
                ) : null}
              </View>
              <Button label="Save and start" onPress={finish} />
            </>
          )}
        </StepBox>
      </DoneStage>
    </ScreenView>
  );
};

export default Start;

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 0, paddingTop: 0 },
  top: { paddingHorizontal: space.screenX, paddingTop: spacing.sm },
  items: { gap: spacing.md },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.input,
    borderWidth: borderWidth.hairline,
  },
  /** As tall as the button that takes its place. */
  hint: { height: size.control, justifyContent: "center" },
  icon: { width: 48, alignItems: "center" },
  words: { flex: 1, gap: spacing.xs },
});
