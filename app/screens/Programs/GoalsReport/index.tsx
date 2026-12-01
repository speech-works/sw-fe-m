import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { showPipMoment } from "../../../components/Pip";
import { StyleSheet, View } from "react-native";
import {
  getProgramGoals,
  reportProgramGoals,
} from "../../../api/programGoals";
import {
  GoalHarness,
  GoalReport,
  ProgramGoal,
} from "../../../api/programGoals/types";
import {
  Button,
  Divider,
  Icon,
  Page,
  Spinner,
  Text,
  haptics,
  icons,
  radius,
  space,
  spacing,
  useTheme,
} from "../../../design-system";
import {
  ExploreStackNavigationProp,
  ExploreStackRouteProp,
} from "../../../navigators/stacks/ExploreStack/types";
import { showErrorBottomSheet } from "../../../util/functions/bottomSheet";
import { track } from "../../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../../util/analytics/analyticsEvents";
import { GoalRow } from "./GoalRow";
import { prefillAnswers } from "./prefill";
import { reportSummary, reportTitle } from "./labels";
import { defaultPlannedDay } from "./PlannedDayPicker";
import { askForReviewSoon } from "../../../util/functions/askForReview";

/**
 * ===========================================================================
 * THE REPORT: a program does not close until this is answered
 * ---------------------------------------------------------------------------
 * On day 1 the user named a few things. This is where they say what happened.
 *
 * ── ANY ANSWER CLOSES IT ───────────────────────────────────────────────────
 * "Not yet" on every goal is a complete, valid report. Nothing in the product
 * treats it as a failure, and the goals stay open and keep surfacing
 * afterwards, because not yet is a state rather than an ending. The screen says
 * so out loud, because somebody who thinks they have to report success will
 * either lie or leave, and both cost us the only honest data we have.
 *
 * ── THE GATE IS ON THE SERVER ──────────────────────────────────────────────
 * PackProgressService.finalisePack refuses to close a pack while any goal in
 * the run has no answer. This screen is how that gets answered, not what
 * enforces it. Backing out is allowed; the program simply stays open and this
 * screen is offered again next time they open it.
 * ===========================================================================
 */
const GoalsReportScreen = () => {
  const navigation =
    useNavigation<ExploreStackNavigationProp<"ProgramGoalsReport">>();
  const route = useRoute<ExploreStackRouteProp<"ProgramGoalsReport">>();
  const { packId } = route.params;
  const { colors } = useTheme();

  const [harness, setHarness] = useState<GoalHarness | null>(null);
  const [goals, setGoals] = useState<ProgramGoal[]>([]);
  const [answers, setAnswers] = useState<Record<string, GoalReport>>({});
  /** The day under each "Planned" answer, by goal id. */
  const [plannedDays, setPlannedDays] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [closed, setClosed] = useState(false);
  // Pip's moment: "the program is done" plays once, when the page switches to its closed state (founder 2026-11-26).
  const pipFired = useRef(false);
  useEffect(() => {
    if (!closed || pipFired.current) return;
    pipFired.current = true;
    void showPipMoment("program-finished");
  }, [closed]);
  /**
   * ── ASK ONLY WHAT IS STILL OPEN ────────────────────────────────────────────
   * Some last days already ask this question inside the day (Word Swap day 7
   * step 5), and Home's card can answer goals too. Asking again here made the
   * reader answer the same five words twice. Goals that arrive with an answer
   * are not shown again (the answer is still sent), and when every goal has
   * one, the screen saves straight away and shows the summary.
   */
  const [answeredAtLoad, setAnsweredAtLoad] = useState<Set<string>>(new Set());
  const [autoSubmit, setAutoSubmit] = useState(false);

  useEffect(() => {
    let alive = true;
    getProgramGoals(packId)
      .then((state) => {
        if (!alive) return;
        if (!state.harness || state.goals.length === 0) {
          navigation.goBack();
          return;
        }
        setHarness(state.harness);
        setGoals(state.goals);
        // Somebody may have answered some of these already, through the card on
        // Home. Start from what the server holds rather than from blank.
        const prefilled = prefillAnswers(state.goals);
        setAnswers(prefilled);
        setAnsweredAtLoad(new Set(Object.keys(prefilled)));
        setAutoSubmit(state.goals.every((g) => prefilled[g.id]));
        // A plan made earlier keeps its day; it is not reset to tomorrow.
        setPlannedDays(
          Object.fromEntries(
            state.goals
              .filter((g) => g.report === "PLANNED" && g.plannedFor)
              .map((g) => [g.id, g.plannedFor as string]),
          ),
        );
      })
      .catch(() => {
        if (!alive) return;
        showErrorBottomSheet(
          "Could not load your goals",
          "Please try again in a moment.",
        );
        navigation.goBack();
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [packId, navigation]);

  /**
   * PackModule reaches this screen with `replace`, so it is no longer under us.
   * When the module was itself the entry point (a deep link, a notification)
   * there can be nothing to go back TO, and "Done" would do nothing at all.
   */
  const leave = useCallback(() => {
    // A finished program is the best moment to ask for a store rating.
    if (closed) askForReviewSoon();
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.navigate("Explore", {});
  }, [navigation, closed]);

  const allAnswered = useMemo(
    () => goals.length > 0 && goals.every((g) => answers[g.id]),
    [goals, answers],
  );

  const submit = useCallback(async () => {
    setSaving(true);
    try {
      const result = await reportProgramGoals(
        packId,
        goals.map((g) => ({
          goalId: g.id,
          report: answers[g.id],
          plannedFor:
            answers[g.id] === "PLANNED"
              ? plannedDays[g.id] ?? defaultPlannedDay()
              : null,
        })),
      );
      haptics.medium();
      track(ANALYTICS_EVENTS.PROGRAM_GOALS_REPORTED, {
        packId,
        answerType: harness?.answerType ?? "deed",
        questionVersion: harness?.version ?? 0,
        total: goals.length,
        full: goals.filter((g) => answers[g.id] === "FULL").length,
        partial: goals.filter((g) => answers[g.id] === "PARTIAL").length,
        none: goals.filter((g) => answers[g.id] === "NONE").length,
        noNeed: goals.filter((g) => answers[g.id] === "NO_NEED").length,
        planned: goals.filter((g) => answers[g.id] === "PLANNED").length,
        packClosed: result.packClosed,
      });
      setGoals(result.goals);
      setClosed(true);
    } catch (err: any) {
      showErrorBottomSheet(
        "Could not save your answers",
        err?.response?.data?.message ?? "Please try again in a moment.",
      );
    } finally {
      setSaving(false);
    }
  }, [packId, goals, answers, plannedDays, harness]);

  // Every goal already answered: save once, with no second question.
  useEffect(() => {
    if (!autoSubmit || loading || !harness) return;
    setAutoSubmit(false);
    void submit();
  }, [autoSubmit, loading, harness, submit]);

  const openGoals = useMemo(
    () => goals.filter((g) => !answeredAtLoad.has(g.id)),
    [goals, answeredAtLoad],
  );
  // Nothing open but not closed either: the save just failed. Show every goal
  // so the screen is not empty, and Finish retries.
  const shownGoals = openGoals.length > 0 ? openGoals : goals;

  if (
    loading ||
    !harness ||
    autoSubmit ||
    (saving && !closed && openGoals.length === 0)
  ) {
    return (
      <Page title="" onBack={() => navigation.goBack()}>
        <View style={styles.centre}>
          <Spinner />
        </View>
      </Page>
    );
  }

  // ── AFTER ────────────────────────────────────────────────────────────────
  // Quiet on purpose. Nothing here is called a success or a failure, because
  // the user chose these goals themselves and a score across them would rank
  // somebody who named three hard things below somebody who named three easy
  // ones. What it does is show them their own words back.
  if (closed) {
    return (
      <Page
        title="You finished the program"
        description="Your goals stay here for you."
        footer={<Button label="Done" onPress={leave} />}
      >
        <View style={styles.summary}>
          {goals.map((goal) => (
            <View key={goal.id} style={styles.summaryRow}>
              <Text variant="body" color="primary" style={styles.flex}>
                {goal.text}
              </Text>
              {/* `bodySm` against the goal's `body`. `label` is 13 against 16,
                  which read as a footnote rather than as the answer to the
                  line beside it. */}
              <Text variant="bodySm" color="secondary">
                {reportSummary(goal)}
              </Text>
            </View>
          ))}
        </View>
      </Page>
    );
  }

  return (
    <Page
      title={reportTitle(harness.reportPrompt, shownGoals.length)}
      description="There is no wrong answer. This is the last step."
      onBack={() => navigation.goBack()}
      footer={
        <Button
          label={saving ? "Saving..." : "Finish"}
          variant="primary"
          disabled={!allAnswered || saving}
          onPress={submit}
        />
      }
    >
      {shownGoals.map((goal, i) => (
        <View key={goal.id} style={styles.goal}>
          {i > 0 && <Divider />}
          <GoalRow
            goal={goal}
            smallerExample={harness.smallerExample}
            selected={answers[goal.id] ?? null}
            onSelect={(report) => {
              setAnswers((prev) => ({ ...prev, [goal.id]: report }));
              if (report === "PLANNED") {
                setPlannedDays((prev) =>
                  prev[goal.id] ? prev : { ...prev, [goal.id]: defaultPlannedDay() },
                );
              }
            }}
            plannedFor={plannedDays[goal.id]}
            onPlannedFor={(day) =>
              setPlannedDays((prev) => ({ ...prev, [goal.id]: day }))
            }
          />
        </View>
      ))}

      <View
        style={[styles.note, { backgroundColor: colors.surface.control }]}
      >
        <Icon name={icons.info} size={16} color={colors.text.secondary} />
        <Text variant="bodySm" color="secondary" style={styles.flex}>
          Whatever you pick, anything still open stays on your list. You can
          come back to it.
        </Text>
      </View>
    </Page>
  );
};

const styles = StyleSheet.create({
  centre: { paddingVertical: space.sectionGap },
  flex: { flex: 1 },
  goal: { gap: space.sectionGap },
  summary: { gap: space.rowGap },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.inlineGap,
  },
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.inlineGap,
    padding: space.cardPad,
    borderRadius: radius.input,
    marginTop: spacing.sm,
  },
});

export default GoalsReportScreen;
