import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useMemo } from "react";
import { Image, StyleSheet, View } from "react-native";
import { usePracticeCategorySummaryStore } from "../../../stores/practiceCategorySummary";
import { useUserStore } from "../../../stores/user";
import {
  useTheme,
  accentEdge,
  spacing,
  space,
  radius,
  Text,
} from "../../../design-system";
import PressableScale from "../../../components/PressableScale";

// We need to navigate deep into DailyPracticeStack
type RootStackParamList = {
  DailyPracticeStack: {
    screen:
    | "ReadingPracticeStack"
    | "FunPracticeStack"
    | "CognitivePracticeStack"
    | "ExposureStack";
  };
};

type Practice = {
  name: string;
  subtitle: string;
  weeklyCount: number;
  badge?: string;
  /** Which tile art (app/assets/practice-tiles: Pip dressed for the practice). */
  iconKey: "reading" | "fun" | "cognitive" | "exposure";
  route: string;
  /** Vivid energy accent — keys of `colors.accent`/`colors.accentOn` (Community-card pattern).
   *  Chosen distinct + to contrast each card's avatar plate. */
  accent: "info" | "warning" | "danger" | "purple";
};

/* Pip on each tile (founder, 2026-11-28): reading glasses and a hand on his cheek (Reading), paper 3D glasses (Fun),
 * hypnotic eyes and open palms (Cognitive), hero mask and cape, waving (Exposure). Still pictures, drawn by Pip's own
 * engine from design/practice-tiles (render.mjs), so the grid has no scroll-dependent work. Each picture's blob is the
 * tile's halo colour (haloAccentFor), the same in light and dark. */
const TILE_ART = {
  reading: require("../../../assets/practice-tiles/reading.png"),
  fun: require("../../../assets/practice-tiles/fun.png"),
  cognitive: require("../../../assets/practice-tiles/cognitive.png"),
  exposure: require("../../../assets/practice-tiles/exposure.png"),
} as const;
/** The picture's size (Pip's picture is 372 x 322) and how far it runs past the tile's right and bottom edges. */
const ART_W = 150;
const ART_H = (ART_W * 322) / 372;
const ART_BLEED_RIGHT = -18;
const ART_BLEED_BOTTOM = -4;
const PracticeGrid = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors, elevation } = useTheme();
  const { user } = useUserStore();
  const { categories, fetchSummary } = usePracticeCategorySummaryStore();

  useFocusEffect(
    React.useCallback(() => {
      if (!user?.id) {
        return;
      }

      fetchSummary(user.id).catch((error) => {
        console.error("PracticeGrid summary error:", error);
      });
    }, [fetchSummary, user?.id]),
  );

  const getCount = useCallback(
    (type: string) => {
      return (
        categories.find((category) => category.contentType === type)?.weekly
          .completedCount || 0
      );
    },
    [categories],
  );

  const practices = useMemo<Practice[]>(
    () => [
      {
        name: "Reading",
        subtitle: "Read Aloud",
        weeklyCount: getCount("READING_PRACTICE"),
        iconKey: "reading",
        route: "ReadingPracticeStack",
        accent: "info",
      },
      {
        name: "Fun",
        subtitle: "Expression",
        weeklyCount: getCount("FUN_PRACTICE"),
        iconKey: "fun",
        route: "FunPracticeStack",
        accent: "warning",
      },
      {
        name: "Cognitive",
        subtitle: "Focus",
        weeklyCount: getCount("COGNITIVE_PRACTICE"),
        // No category-level FREE badge: only Breathing + Meditation are free;
        // Reframe and Mirror Work cost stamina. Item-level badges stay accurate.
        iconKey: "cognitive",
        route: "CognitivePracticeStack",
        accent: "danger",
      },
      {
        name: "Exposure",
        subtitle: "Courage",
        weeklyCount: getCount("EXPOSURE_PRACTICE"),
        iconKey: "exposure",
        route: "ExposureStack",
        accent: "purple",
      },
    ],
    [getCount],
  );

  const handlePress = (route: string) => {
    // @ts-ignore - Simple navigation wrapper
    navigation.navigate("DailyPracticeStack", { screen: route });
  };

  return (
    <View style={styles.container}>
      <Text variant="h3">Jump In</Text>
      <View style={styles.grid}>
        {practices.map((p, i) => {
          const on = colors.accentOn[p.accent];
          return (
            <PressableScale
              key={i}
              onPress={() => handlePress(p.route)}
              scaleTo={0.97}
              style={styles.cardWrapper}
            >
              {/* Solid vivid accent fill + dark on-text — the Community card pattern. */}
              {/* The tile is a filled accent object on the neutral ground: no-op on ink,
                  a boundary on paper, where `fun` sand is 1.42:1 and the tile's
                  top edge dissolves into the canvas. */}
              <View style={[styles.cardFill, { backgroundColor: colors.accent[p.accent] }, accentEdge(colors, p.accent)]}>
                <View style={styles.cardHeader}>
                  <View style={styles.headerRow}>
                    <Text variant="eyebrow" color={on}>
                      {p.subtitle}
                    </Text>
                    {/* Count chip — a small dark surface chip (the in-app card-chip pattern). */}
                    <View style={[styles.countBadge, { backgroundColor: colors.surface.default }]}>
                      <Text variant="caption" color="primary">{p.weeklyCount}</Text>
                    </View>
                  </View>
                  <Text variant="h3" color={on}>{p.name}</Text>
                </View>
                <Image source={TILE_ART[p.iconKey]} style={styles.art} accessible={false} />
              </View>

              {p.badge ? (
                <View style={[styles.cornerBadge, { backgroundColor: colors.accent.success }, accentEdge(colors, "success"), elevation.e2]}>
                  <Text variant="eyebrow" color={colors.accentOn.success}>
                    {p.badge}
                  </Text>
                </View>
              ) : null}
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
};

export default React.memo(PracticeGrid);

const styles = StyleSheet.create({
  container: {
    gap: space.groupGap,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between", // Push to edges
    rowGap: space.groupGap, // Vertical gap
  },
  cardWrapper: {
    width: "48%", // Force 2 columns
    aspectRatio: 0.9, // Keep consistent shape (slightly taller than square)
    borderRadius: radius.card,
  },
  cardFill: {
    flex: 1,
    borderRadius: radius.card,
    padding: spacing.xl,
    justifyContent: "space-between",
    position: "relative",
    overflow: "hidden",
  },
  cardHeader: {
    zIndex: 2,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  art: {
    position: "absolute",
    right: ART_BLEED_RIGHT,
    bottom: ART_BLEED_BOTTOM,
    width: ART_W,
    height: ART_H,
  },
  countBadge: {
    minWidth: spacing["2xl"],
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  cornerBadge: {
    position: "absolute",
    top: -spacing.sm,
    right: -spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.chip,
    zIndex: 10,
  },
});
