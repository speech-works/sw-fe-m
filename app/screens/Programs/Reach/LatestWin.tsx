import React from "react";
import { StyleSheet, View } from "react-native";
import { GoalBlock, ProgramGoal } from "../../../api/programGoals/types";
import { Text, mix, radius, spacing, useTheme } from "../../../design-system";
import { Halo } from "../../Home/components/ReachRow";
import { formatShortDate } from "../GoalsReport/labels";

/** The newest deed they said they did, across every block, with its program. */
export function latestWin(
  blocks: GoalBlock[],
): { goal: ProgramGoal; packTitle: string } | null {
  let best: { goal: ProgramGoal; packTitle: string } | null = null;
  for (const block of blocks) {
    for (const goal of block.goals) {
      if (goal.answerType !== "deed" || goal.report !== "FULL") continue;
      const at = goal.closedAt ?? goal.reportedAt;
      const bestAt = best ? (best.goal.closedAt ?? best.goal.reportedAt) : null;
      if (!best || (at && (!bestAt || at > bestAt))) {
        best = { goal, packTitle: block.packTitle };
      }
    }
  }
  return best;
}

/**
 * The top of Reach (review R8, 2026-11-29): the newest thing they did, lit the
 * way Home's Reach row is lit when something was done.
 *
 * ONE GOAL AND NO COUNTS. A count here would be a total across programs, which
 * this screen refuses everywhere else. It is only shown once something is
 * done: the light has to be earned, the same rule as the Home row.
 */
export function LatestWin({ goal, packTitle }: { goal: ProgramGoal; packTitle: string }) {
  const { colors, scheme } = useTheme();
  const dark = scheme !== "light";
  const date = formatShortDate(goal.closedAt ?? goal.reportedAt);
  // The Home row's lit card: a hair above the canvas on ink, a surface on paper.
  const cardBg = dark
    ? mix(colors.background.canvas, colors.surface.elevated, 0.16)
    : colors.surface.elevated;

  return (
    <View
      accessible
      accessibilityLabel={`You did this. ${goal.text}. ${packTitle}${date ? `, ${date}` : ""}`}
      style={[styles.card, { backgroundColor: cardBg, borderColor: colors.border.hairline }]}
    >
      <Halo glow="on" dark={dark} colors={colors} />
      <View style={styles.inner}>
        <Text variant="eyebrow" color={colors.accentText.success}>
          YOU DID THIS
        </Text>
        <Text variant="h2" color="primary" numberOfLines={3} style={styles.said}>
          {goal.text}
        </Text>
        <Text variant="caption" color={colors.text.secondary} numberOfLines={1}>
          {[date, packTitle].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    paddingTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  inner: { position: "relative" },
  said: { marginTop: spacing.sm, marginBottom: spacing.sm },
});
