import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useUserStore } from "../../../../../stores/user";
import { getLevelStage, LevelStage } from "../../../../../api/users";
import {
  useTheme,
  spacing,
  radius,
  fonts,
  Text,
  ProgressBar,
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

  const level = stage?.level ?? user?.level ?? 1;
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
      {isLoading ? (
        <Text variant="bodySm" color="secondary">Synchronizing Data…</Text>
      ) : activeTotalXp > 0 ? (
        <>
          <View style={styles.headerRow}>
            <Text variant="h2" style={styles.level}>Level {level}</Text>
            <Text variant="bodySm" color="secondary">{activeTotalXp} XP</Text>
          </View>
          <ProgressBar value={progressPercent} max={100} color={colors.text.accent} />
          <Text variant="bodySm" color="secondary">
            {xpRemaining} XP to level {level + 1}
          </Text>
        </>
      ) : (
        <View style={styles.emptyXp}>
          <Text variant="h3">Unlock Your Potential</Text>
          <Text variant="bodySm" color="secondary">Earn XP with every practice.</Text>
        </View>
      )}
    </View>
  );
};

export default Achievements;

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    padding: spacing["2xl"],
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: spacing.md,
  },
  level: { fontFamily: fonts.extrabold },
  emptyXp: {
    gap: spacing.xxs,
  },
});
