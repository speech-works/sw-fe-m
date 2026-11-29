import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { updateProgramGoal } from "../../../api/programGoals";
import { GoalReport, ProgramGoal } from "../../../api/programGoals/types";
import {
  Button,
  ChoiceList,
  Sheet,
  Text,
  haptics,
  spacing,
} from "../../../design-system";
import { track } from "../../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../../util/analytics/analyticsEvents";
import { reportLabel, reportOptions } from "../GoalsReport/labels";
import {
  PlannedDayPicker,
  defaultPlannedDay,
} from "../GoalsReport/PlannedDayPicker";

export interface AnswerSaved {
  goal: ProgramGoal;
  /** Set when this answer takes them past everything they closed before. */
  furthest: { xp: number } | null;
}

/**
 * ===========================================================================
 * ANSWER ONE GOAL FROM REACH (review R1, 2026-11-29)
 * ---------------------------------------------------------------------------
 * Reach was read-only, so the only way to move a goal was Home's card, which
 * shows the oldest one once a day. This is the same answer, on any open goal,
 * whenever they choose to tap it.
 *
 * Nothing new is invented here. The answers are the program's own
 * (`reportOptions`, the same list the report screen shows), "Planned" opens the
 * same day picker, and saving goes through `updateProgramGoal`, which Home's
 * card and the daily log already use. "Did it" that is their furthest yet plays
 * FurthestMoment, which the screen mounts after this sheet has gone: two live
 * native modals at once freeze touches on iOS.
 *
 * The answer they already gave starts selected, so opening the sheet by
 * accident and closing it changes nothing, and "Save" stays off until they pick
 * something different.
 * ===========================================================================
 */
export function AnswerSheet({
  goal,
  onClose,
  onSaved,
  onDismissed,
}: {
  /** Null hides the sheet. */
  goal: ProgramGoal | null;
  onClose: () => void;
  onSaved: (saved: AnswerSaved) => void;
  /** Once the sheet has fully gone, so a moment can take the screen. */
  onDismissed?: () => void;
}) {
  // The goal stays rendered while the sheet animates out.
  const [shown, setShown] = useState<ProgramGoal | null>(goal);
  const [picked, setPicked] = useState<GoalReport | null>(null);
  const [day, setDay] = useState<string>(defaultPlannedDay());
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!goal) return;
    setShown(goal);
    setPicked(goal.report);
    setDay(goal.plannedFor ?? defaultPlannedDay());
    setFailed(false);
  }, [goal]);

  const current = shown;
  const changed =
    !!current &&
    !!picked &&
    (picked !== current.report ||
      (picked === "PLANNED" && day !== (current.plannedFor ?? null)));

  const save = async () => {
    if (!current || !picked || !changed) return;
    haptics.light();
    setSaving(true);
    setFailed(false);
    try {
      const result = await updateProgramGoal(
        current.id,
        picked,
        picked === "PLANNED" ? day : null,
      );
      track(ANALYTICS_EVENTS.REACH_GOAL_ANSWERED, { answer: picked.toLowerCase() });
      if (picked === "FULL" && current.answerType === "deed") {
        track(ANALYTICS_EVENTS.PROGRAM_GOAL_CLOSED, {
          surface: "reach",
          isFurthest: result.isFurthest,
          xpAwarded: result.xpAwarded,
        });
      }
      const { isFurthest, xpAwarded, ...saved } = result;
      onSaved({
        goal: { ...current, ...saved },
        furthest:
          picked === "FULL" && current.answerType === "deed" && isFurthest
            ? { xp: xpAwarded }
            : null,
      });
    } catch {
      // Left open with the choice still made. A tap that silently did nothing
      // is worse than a retry.
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const options = current
    ? reportOptions(current.reportStyle).map((option) => ({
        key: option,
        label: reportLabel(current.reportStyle, option),
      }))
    : [];

  return (
    <Sheet
      visible={!!goal}
      onClose={onClose}
      onDismissed={() => {
        setShown(null);
        onDismissed?.();
      }}
      footer={
        <Button
          label="Save"
          onPress={save}
          loading={saving}
          disabled={!changed || saving}
          fullWidth
        />
      }
    >
      {current ? (
        <View style={styles.root}>
          <Text variant="label" color="tertiary">
            {current.answerType === "prediction" ? "DID IT HAPPEN?" : "WHERE IS IT NOW?"}
          </Text>
          {/* Their words, exactly, and the only heading the sheet needs. */}
          <Text variant="h3" color="primary">
            {current.text}
          </Text>

          <ChoiceList
            options={options}
            selected={picked ? [picked] : []}
            onToggle={(key) => setPicked(key as GoalReport)}
            accessibilityPrefix={current.text}
          />

          {picked === "PLANNED" ? (
            <PlannedDayPicker value={day} onChange={setDay} />
          ) : null}

          {failed ? (
            <Text variant="bodySm" color="secondary">
              That did not save. Check your connection and try again.
            </Text>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
});
