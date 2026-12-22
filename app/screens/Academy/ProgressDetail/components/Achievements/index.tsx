import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useUserStore } from "../../../../../stores/user";
import { getLevelStage, LevelStage } from "../../../../../api/users";
import {
  useTheme,
  spacing,
  radius,
  size,
  fonts,
  Text,
  Icon,
  icons,
} from "../../../../../design-system";

type AchievementsProps = {
  stageData?: LevelStage | null;
};

/** The "Your level" card: the level, the XP total and the way to the next level. */
const Achievements = ({ stageData }: AchievementsProps) => {
  const { colors } = useTheme();
  const { user } = useUserStore();
  const [stage, setStage] = useState<LevelStage | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (stageData) {
      setStage(stageData);
      setIsLoading(false);
      return;
    }

    if (!user) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    getLevelStage()
      .then(setStage)
      .catch((err) => console.error(err))
      .finally(() => setIsLoading(false));
  }, [stageData, user]);

  const activeTotalXp = stage?.totalXp ?? user?.totalXp ?? 0;
  const xpIntoLevel = Math.max(0, activeTotalXp - (stage?.currentLevelXpFloor || 0));
  const xpForNextLevel = Math.max(
    1,
    (stage?.nextLevelXpCeiling || 100) - (stage?.currentLevelXpFloor || 0),
  );
  const xpRemaining = xpForNextLevel - xpIntoLevel;
  const progressPercent = Math.min(100, Math.round((xpIntoLevel / xpForNextLevel) * 100));

  return (
    <View style={[styles.card, { backgroundColor: colors.surface.elevated }]}>
      {/* Header + XP */}
      <View style={styles.headerSection}>
        <View style={styles.headerRow}>
          <Text variant="eyebrow" color="tertiary">Your level</Text>
          <Icon name={icons.win} size={size.icon} color={colors.text.tertiary} />
        </View>

        {/* A panel inset into this card — `surface.inset`, the same role the four
            report cards below use. On ink it is the value it always was; on paper
            it stops being the card's own colour with a hairline drawn on it. */}
        <View style={[styles.xpBadge, { backgroundColor: colors.surface.inset, borderColor: colors.border.hairline }]}>
          <Icon name={icons.proud} size={size.iconInline} color={colors.feedback.warningText} />
          <Text variant="bodySm" style={styles.bold}>{isLoading ? "..." : activeTotalXp} XP</Text>
        </View>

        {isLoading ? (
          <Text variant="bodySm" color="secondary">Synchronizing Data…</Text>
        ) : activeTotalXp > 0 ? (
          <View style={styles.progress}>
            {stage ? <Text variant="h3">Level {stage.level}</Text> : null}
            <View style={[styles.progressBg, { backgroundColor: colors.surface.control, borderColor: colors.border.strong }]}>
              {/* The fill of a meter is a thin graphic, not a card fill: the bright
                  gold measured 1.28:1 against the taupe track on paper, so the
                  one thing this bar says was the least visible part of it.
                  `accentText.warning` is the per-scheme on-surface cut. */}
              <View style={[styles.progressFill, { width: `${progressPercent}%`, backgroundColor: colors.accentText.warning }]} />
            </View>
            <Text variant="caption" color="secondary">
              {xpRemaining < 50 ? "Almost there! " : ""}
              Only {xpRemaining} XP more for Level {stage ? stage.level + 1 : 2}
            </Text>
          </View>
        ) : (
          <View style={styles.emptyXp}>
            <Text variant="h3">Unlock Your Potential</Text>
            <Text variant="bodySm" color="secondary">Earn XP with every practice.</Text>
          </View>
        )}
      </View>
    </View>
  );
};

export default Achievements;

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing["2xl"],
  },
  bold: { fontFamily: fonts.bold },
  headerSection: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  xpBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    alignSelf: "flex-start",
    borderWidth: StyleSheet.hairlineWidth,
  },
  progress: {
    gap: spacing.sm,
  },
  progressBg: {
    height: 10,
    borderRadius: radius.full,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
  progressFill: {
    height: "100%",
    borderRadius: radius.full,
  },
  emptyXp: {
    gap: spacing.xxs,
  },
});
