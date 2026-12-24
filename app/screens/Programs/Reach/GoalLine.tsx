import React from "react";
import { StyleSheet, View } from "react-native";
import PressableScale from "../../../components/PressableScale";
import {
  Icon,
  Text,
  accentEdge,
  hitTarget,
  icons,
  radius,
  space,
  spacing,
  useTheme,
  useControlFill,
} from "../../../design-system";
import { ProgramGoal } from "../../../api/programGoals/types";
import { localDayKey } from "../../Home/components/WaitingGoalCard";
import {
  formatPlannedDay,
  formatShortDate,
  reportLabel,
  reportSummary,
} from "../GoalsReport/labels";

/** Done, still open, or answered and finished for a reason that is not doing. */
export type GoalLineState = "done" | "open" | "closed";

export function goalLineState(goal: ProgramGoal): GoalLineState {
  if (goal.answerType === "deed" && goal.report === "FULL") return "done";
  return goal.closedAt ? "closed" : "open";
}

/**
 * One goal, as it reads months later.
 *
 * ── THE MARK IS NOT A SCORE ────────────────────────────────────────────────
 * Three states, and only one of them is a tick. Nothing here adds up to a
 * percentage, and nothing is red. A goal they have not reached is not a failed
 * goal, it is a goal.
 *
 * ── OPEN GOALS ARE THE ONES YOU CAN TOUCH (Reach review R1/R2, 2026-11-29) ─
 * Every goal that was not done used to be the same dim grey under the same
 * hourglass, and none of them did anything when tapped. Now an open goal has
 * full-contrast words, an empty ring where the tick will go, and a chevron,
 * and tapping it opens the answer sheet. A closed one is muted with a short
 * dash: it is finished, so there is nothing to invite.
 *
 * Their order is kept. Sorting open goals to the top would rewrite the order
 * they chose on day 1, which is the one order this screen promises to keep.
 */
export function GoalLine({
  goal,
  onPress,
}: {
  goal: ProgramGoal;
  /** Only for open goals. */
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const state = goalLineState(goal);
  const date = formatShortDate(goal.closedAt);
  const plan = goal.report === "PLANNED" && goal.plannedFor ? goal.plannedFor : null;

  const caption = plan
    ? null
    : goal.report
      ? `${reportSummary(goal)}${date ? ` · ${date}` : ""}`
      : state === "open"
        ? "Not answered yet"
        : null;

  const mark =
    state === "done" ? (
      <Icon name={icons.success} size={20} color={colors.feedback.successText} />
    ) : state === "open" ? (
      <View style={[styles.ring, { borderColor: colors.text.secondary }]} />
    ) : (
      <View style={styles.markBox}>
        <View style={[styles.dash, { backgroundColor: colors.text.tertiary }]} />
      </View>
    );

  const body = (
    <>
      <View style={styles.mark}>{mark}</View>
      <View style={styles.body}>
        <Text variant="body" color={state === "closed" ? "secondary" : "primary"}>
          {goal.text}
        </Text>
        {plan ? <PlannedChip day={plan} /> : null}
        {caption ? (
          <Text variant="caption" color="tertiary">
            {caption}
          </Text>
        ) : null}
      </View>
      {onPress ? (
        <Icon name={icons.chevronRight} size={18} color={colors.text.tertiary} />
      ) : null}
    </>
  );

  if (!onPress || state !== "open") {
    return <View style={styles.root}>{body}</View>;
  }

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${goal.text}. ${plan ? `Planned for ${formatPlannedDay(plan)}` : caption ?? ""}. Answer`}
      style={styles.root}
    >
      {body}
    </PressableScale>
  );
}

/**
 * The day they picked, as a thing on the row rather than a footnote under it
 * (Reach review R3). On the day itself it says Today.
 */
function PlannedChip({ day }: { day: string }) {
  const { colors } = useTheme();
  const controlFill = useControlFill();
  const today = day === localDayKey();
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: controlFill,
          borderColor: colors.border.default,
        },
      ]}
    >
      <Icon name={icons.plannedDay} size={14} color={colors.text.accent} />
      <Text variant="caption" color="primary">
        {today ? "Today" : formatPlannedDay(day)}
      </Text>
    </View>
  );
}

/**
 * One fear, and what happened (Reach review R4).
 *
 * A prediction is not a deed, so it gets no tick and no ring. It is their
 * sentence in quotes, and the answer beside it. "It did not" takes a calm
 * colour, because that answer is the evidence the program was built to
 * collect, with the paper edge every bright fill carries so the chip keeps its
 * shape on the light theme. The other two stay neutral: a fear that came true is not a failure,
 * and the app does not get to grade it either way.
 */
export function FearLine({ goal, onPress }: { goal: ProgramGoal; onPress?: () => void }) {
  const { colors } = useTheme();
  const controlFill = useControlFill();
  const answer = goal.report ? reportLabel(goal.reportStyle, goal.report) : "";
  const didNot = goal.report === "NONE";

  const content = (
    <>
      <Text variant="body" color="primary" style={styles.body}>
        {`“${goal.text}”`}
      </Text>
      {answer ? (
        <View
          style={[
            styles.answerChip,
            didNot
              ? [{ backgroundColor: colors.accent.info }, accentEdge(colors, "info", true)]
              : {
                  backgroundColor: controlFill,
                  borderColor: colors.border.default,
                  borderWidth: StyleSheet.hairlineWidth,
                },
          ]}
        >
          <Text variant="caption" color={didNot ? colors.accentOn.info : colors.text.secondary}>
            {answer}
          </Text>
        </View>
      ) : (
        <Text variant="caption" color="tertiary">
          Not answered yet
        </Text>
      )}
      {onPress ? (
        <Icon name={icons.chevronRight} size={18} color={colors.text.tertiary} />
      ) : null}
    </>
  );

  if (!onPress) return <View style={[styles.root, styles.fear]}>{content}</View>;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${goal.text}. ${answer || "Not answered yet"}. Answer`}
      style={[styles.root, styles.fear]}
    >
      {content}
    </PressableScale>
  );
}

const MARK = 20;

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.iconText,
    paddingVertical: spacing.sm,
    minHeight: hitTarget.min,
  },
  fear: { alignItems: "center" },
  // Sits on the first line of the goal's words, whatever the mark is.
  mark: { width: MARK, height: 24, alignItems: "center", justifyContent: "center" },
  ring: { width: 18, height: 18, borderRadius: radius.full, borderWidth: 2 },
  markBox: { width: MARK, alignItems: "center" },
  dash: { width: 10, height: 2, borderRadius: radius.full },
  body: { flex: 1, gap: spacing.xxs },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.chip,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.xxs,
  },
  answerChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.chip,
  },
});
