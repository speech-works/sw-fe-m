import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
} from "react-native-reanimated";
import {
  PracticeIcon,
  haloAccentFor,
} from "../../../../../assets/practice-icons/PracticeIcon";
import { AnimatedMirrorWorkIcon } from "../../../../../assets/practice-icons/AnimatedMirrorWorkIcon";
import PressableScale from "../../../../../components/PressableScale";
import PracticeCategoryProgressCard from "../../components/PracticeCategoryProgressCard";
import {
  CDPStackNavigationProp,
  CDPStackParamList,
} from "../../../../../navigators/stacks/ExploreStack/DailyPracticeStack/CognitivePracticeStack/types";
import { usePracticeCategorySummaryStore } from "../../../../../stores/practiceCategorySummary";
import { useUserStore } from "../../../../../stores/user";
import {
  size,
  Page,
  Text,
  Icon,
  icons,
  useTheme,
  accentEdge,
  useMotion,
  easing,
  spacing,
  radius,
} from "../../../../../design-system";
import { useOnScreen } from "../../../../../design-system/useOnScreen";

/** Vivid accent role per sub-category — keeps each card distinct while the whole
 *  list lives on the dark canvas (the PracticeGrid solid-accent recipe). */
type CognitiveAccent = "info" | "success" | "warning" | "purple" | "danger";

const Ripple = ({ color, size, loop, offset }: { color: string; size: number; loop: any; offset: number }) => {
  const style = useAnimatedStyle(() => {
    const progress = (loop.value + offset) % 1;
    // Ease out the scale slightly by interpolating it non-linearly, or just keep linear. Linear looks good for ripples.
    return {
      transform: [{ scale: interpolate(progress, [0, 1], [1, 2.8]) }],
      opacity: interpolate(progress, [0, 0.7, 1], [0.6, 0.1, 0]),
    };
  });

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: color,
        },
        style,
      ]}
      pointerEvents="none"
    />
  );
};

const RippleBackground = ({ color, size }: { color: string; size: number }) => {
  const { reduced } = useMotion();
  const onScreen = useOnScreen();   // endless loops only while this can be seen
  const loop = useSharedValue(0);

  React.useEffect(() => {
    if (reduced || !onScreen) { cancelAnimation(loop); return; }
    loop.value = withRepeat(
      withTiming(1, { duration: 3000, easing: easing.linear }),
      -1,
      false
    );
    return () => cancelAnimation(loop);
  }, [reduced, onScreen, loop]);

  return (
    <View style={{ position: "absolute", top: 0, left: 0, width: size, height: size, zIndex: -1 }}>
      <Ripple color={color} size={size} loop={loop} offset={0} />
      <Ripple color={color} size={size} loop={loop} offset={0.33} />
      <Ripple color={color} size={size} loop={loop} offset={0.66} />
    </View>
  );
};

const CognitivePractice = () => {
  const navigation =
    useNavigation<CDPStackNavigationProp<keyof CDPStackParamList>>();
  const { colors } = useTheme();
  const { user } = useUserStore();
  const { categories, fetchSummary } = usePracticeCategorySummaryStore();

  useFocusEffect(
    React.useCallback(() => {
      if (!user?.id) {
        return;
      }

      fetchSummary(user.id).catch((error) => {
        console.error("CognitivePractice summary error:", error);
      });
    }, [fetchSummary, user?.id]),
  );

  const cognitivePracticeData: Array<{
    title: string;
    subtitle: string;
    onPress: () => void;
    iconName: string;
    accent: CognitiveAccent;
    badge?: string;
  }> = [
      {
        title: "Guided Breathing",
        subtitle: "Breathing exercise",
        onPress: () => navigation.navigate("BreathingPractice"),
        iconName: "cognitive-guided-breathing",
        accent: "danger", // pink/rose
        badge: "FREE",
      },
      {
        title: "Guided Meditation",
        subtitle: "Mindfulness",
        onPress: () => navigation.navigate("MeditationPractice"),
        iconName: "cognitive-guided-meditation",
        accent: "purple", // violet
        badge: "FREE",
      },
      {
        title: "Reframe Thoughts",
        subtitle: "Transform negative to positive",
        onPress: () => navigation.navigate("ReframePractice"),
        iconName: "cognitive-reframe-thoughts",
        accent: "info", // indigo → blue
      },
      {
        title: "Mirror Work",
        subtitle: "Secondary behavior",
        onPress: () => navigation.navigate("MirrorWorkPrep", { practiceData: {} }),
        iconName: "cognitive-mirror-work",
        accent: "success", // blue → next-closest distinct role
      },
    ];

  const summary = categories.find(
    (category) => category.contentType === "COGNITIVE_PRACTICE",
  );

  return (
    <Page
      title="Cognitive Therapy"
      description="Strengthen your mind and focus with daily exercises."
      onBack={() => navigation.goBack()}
    >
      <View style={styles.cardsContainer}>
        {cognitivePracticeData.map((item, index) => {
          const on = colors.accentOn[item.accent];
          return (
            <PressableScale
              key={index}
              onPress={item.onPress}
              scaleTo={0.97}
              style={styles.cardWrapper}
            >
              {/* Solid vivid accent fill + dark on-text — the PracticeGrid card recipe. */}
              <View
                style={[
                  styles.cardFill,
                  { backgroundColor: colors.accent[item.accent] },
                  accentEdge(colors, item.accent),
                ]}
              >
                <View style={styles.cardContent}>
                  <View style={styles.copy}>
                    <Text variant="h3" color={on}>
                      {item.title}
                    </Text>
                    <Text variant="body" color={on} style={styles.subtitle}>
                      {item.subtitle}
                    </Text>
                  </View>
                  <View style={styles.iconContainer} pointerEvents="none">
                    <View style={styles.iconWrapper}>
                      {/* Halo contrasts the card fill so the icon stays visible. */}
                      {/* Halo contrasts the card fill so the icon stays visible. */}
                      {item.iconName === "cognitive-guided-meditation" && (
                        <RippleBackground
                          color={colors.accent[haloAccentFor(item.accent)]}
                          size={80}
                        />
                      )}
                      {item.iconName === "cognitive-mirror-work" ? (
                        <AnimatedMirrorWorkIcon
                          size={80}
                          housing={colors.accent[haloAccentFor(item.accent)]}
                        />
                      ) : (
                        <PracticeIcon
                          name={item.iconName}
                          size={80}
                          housing={colors.accent[haloAccentFor(item.accent)]}
                        />
                      )}
                    </View>
                  </View>
                </View>

                {/* Start affordance — a small surface chip (the in-app card-chip pattern). */}
                <View
                  style={[
                    styles.startChip,
                    { backgroundColor: colors.surface.default },
                  ]}
                >
                  <Icon name={icons.play} size={size.iconXs} color={colors.text.primary} />
                  <Text variant="label" color="primary">
                    Start
                  </Text>
                </View>
              </View>

              {item.badge && (
                <View
                  style={[
                    styles.cornerBadge,
                    { backgroundColor: colors.accent.success },
                  ]}
                >
                  <Text variant="label" color={colors.accentOn.success}>
                    {item.badge}
                  </Text>
                </View>
              )}
            </PressableScale>
          );
        })}
      </View>

      <PracticeCategoryProgressCard
        summary={summary ?? null}
        title="Your Focus Loop"
        subtitle="This week leads the story. Lifetime work stays visible below."
        badgeLabel="Cognitive"
        accent="purple"
      />
    </Page>
  );
};

export default CognitivePractice;

const styles = StyleSheet.create({
  cardsContainer: {
    gap: spacing.lg,
  },
  cardWrapper: {
    borderRadius: radius.card,
  },
  cardFill: {
    borderRadius: radius.card,
    padding: spacing.xl,
    height: 140,
    position: "relative",
    overflow: "hidden",
    justifyContent: "space-between",
  },
  cardContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    zIndex: 1,
  },
  copy: {
    flex: 1,
    paddingRight: spacing.md,
  },
  subtitle: {
    marginTop: spacing.xxs,
  },
  iconContainer: {
    position: "absolute",
    right: -20,
    bottom: -50,
    zIndex: 0,
  },
  iconWrapper: {
    transform: [{ scale: 1.2 }, { rotate: "-10deg" }],
    opacity: 0.9,
  },
  startChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.chip,
    alignSelf: "flex-start",
    zIndex: 2,
  },
  cornerBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.chip,
    zIndex: 10,
  },
});
