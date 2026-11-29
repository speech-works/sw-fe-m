import React from "react";
import { Share, StyleSheet, View } from "react-native";
import { Keepsake } from "../../../api/keepsakes/types";
import { CoverBook } from "../../../components/ProgramCoverArt";
import {
  Button,
  Card,
  Carousel,
  Divider,
  Text,
  icons,
  radius,
  space,
  spacing,
} from "../../../design-system";
import { programCoverFor } from "../../../util/packs/programCover";
import { track } from "../../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../../util/analytics/analyticsEvents";
import { formatShortDate } from "../GoalsReport/labels";

/** The card as plain text: their own words, nothing of ours added. */
export function keepsakeText(keepsake: Keepsake): string {
  return [
    keepsake.title,
    ...keepsake.answers.map((a) => `${a.label}\n${a.value}`),
  ].join("\n\n");
}

/**
 * The cards a user is holding, one per finished program.
 *
 * A swipeable deck rather than a list, because these are not entries in a log.
 * Each one is a single object the user made, and the whole point of the screen
 * is that it hands them back rather than summarising them.
 *
 * NOTHING IS SCORED HERE, for the same reason nothing is scored on the goals
 * half of this screen. These are personal notes: their line, their plan, their
 * routine. A card with a number on it stops being theirs.
 *
 * ── A CARD YOU CAN USE (review R6, 2026-11-29) ─────────────────────────────
 * It was plain text with no date and no way out. Now it carries the program's
 * cover (the programs have no colour of their own, so the art is what marks
 * whose card it is), the day it was made, and two things to do with it: go
 * back to the program, or share the words, as plain text, through the phone's
 * own share sheet. Sharing is theirs to start; nothing here suggests to whom.
 */
export function KeepsakeDeck({
  keepsakes,
  onOpenProgram,
}: {
  keepsakes: Keepsake[];
  onOpenProgram: (catalogKey: string, packId: string | null) => void;
}) {
  const share = async (keepsake: Keepsake) => {
    try {
      const result = await Share.share({ message: keepsakeText(keepsake) });
      if (result.action === Share.sharedAction) {
        track(ANALYTICS_EVENTS.REACH_CARD_SHARED, { formKey: keepsake.formKey });
      }
    } catch {
      /* The system sheet failed to open. Nothing to undo. */
    }
  };

  return (
    <Carousel
      data={keepsakes}
      keyExtractor={(k) => k.formKey}
      bleedRight={space.screenX}
      dots
      renderItem={({ item: keepsake }) => {
        const cover = programCoverFor(keepsake.catalogKey);
        const made = formatShortDate(keepsake.completedAt);
        return (
          <Card style={styles.card}>
            <View style={styles.head}>
              {cover ? <CoverBook cover={cover} width={COVER_W} radius={radius.sm} /> : null}
              <View style={styles.headText}>
                {keepsake.packTitle ? (
                  <Text variant="caption" color="tertiary" numberOfLines={1}>
                    {keepsake.packTitle}
                  </Text>
                ) : null}
                <Text variant="h3" color="primary">
                  {keepsake.title}
                </Text>
                {made ? (
                  <Text variant="caption" color="tertiary">
                    {`Made ${made}`}
                  </Text>
                ) : null}
              </View>
            </View>

            <Divider />

            {keepsake.answers.map((answer, i) => (
              <View key={`${keepsake.formKey}-${i}`} style={styles.answer}>
                {/* The question is kept with the answer, exactly as the goals
                    half of this screen keeps it: months later "at a counter"
                    means nothing without "where would you use it?" above it. */}
                <Text variant="caption" color="tertiary">
                  {answer.label}
                </Text>
                <Text variant="body" color="primary">
                  {answer.value}
                </Text>
              </View>
            ))}

            <View style={styles.actions}>
              {keepsake.catalogKey ? (
                <Button
                  label="Open program"
                  variant="outline"
                  size="sm"
                  onPress={() => onOpenProgram(keepsake.catalogKey!, keepsake.packId)}
                />
              ) : null}
              <Button
                label="Share"
                variant="outline"
                size="sm"
                leftIcon={icons.share}
                onPress={() => share(keepsake)}
              />
            </View>
          </Card>
        );
      }}
    />
  );
}

const COVER_W = 56;

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  head: { flexDirection: "row", alignItems: "center", gap: space.iconText },
  headText: { flex: 1, gap: spacing.xxs },
  answer: { gap: spacing.xxs },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
