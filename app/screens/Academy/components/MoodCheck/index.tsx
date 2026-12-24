import { useNavigation } from "@react-navigation/native";
import React, { useState } from "react";
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  clamp,
} from "react-native-reanimated";
import { Directions, Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MoodType } from "../../../../api/moodCheck/types";
import {
  ExploreStackNavigationProp,
  ExploreStackParamList,
} from "../../../../navigators/stacks/ExploreStack/types";
import {
  SchemeStatusBar,
  Button,
  Gradient,
  IconButton,
  Text,
  icons,
  radius,
  spacing,
  useTheme,
  accentEdge,
  withAlpha,
} from "../../../../design-system";
import type { SemanticColors } from "../../../../design-system";
import { MoodAvatarLive } from "./MoodAvatar";

const { width, height } = Dimensions.get("window");

type AccentKey = keyof SemanticColors["accent"];
type FeedbackTextKey = keyof SemanticColors["feedback"];

// Emotion → DS accent mapping: angry→danger, calm→success, happy→warning, sad→info.
const emotions = [
  {
    id: MoodType.ANGRY,
    name: "Angry",
    accentKey: "danger" as AccentKey,
    feedbackTextKey: "dangerText" as FeedbackTextKey,
  },
  {
    id: MoodType.CALM,
    name: "Calm",
    accentKey: "success" as AccentKey,
    feedbackTextKey: "successText" as FeedbackTextKey,
  },
  {
    id: MoodType.HAPPY,
    name: "Happy",
    accentKey: "warning" as AccentKey,
    feedbackTextKey: "warningText" as FeedbackTextKey,
  },
  {
    id: MoodType.SAD,
    name: "Sad",
    accentKey: "info" as AccentKey,
    feedbackTextKey: "infoText" as FeedbackTextKey,
  },
];

// The picture: the user's own avatar on the mood's blob (Pip's picture is 372 x 322; its width sets the size).
const CAROUSEL_HEIGHT = Math.min(height * 0.28, 250); // Scale the picture with the screen height, max 250
const AVATAR_SIZE = Math.min(width * 0.8, (CAROUSEL_HEIGHT * 372) / 322);

const RulerTicks = React.memo(() => {
  const { colors, scheme } = useTheme();
  return (
    <>
      {Array.from({ length: 40 }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.rulerLine,
            { backgroundColor: scheme === "dark" ? colors.border.default : colors.surface.control },
            i % 5 === 0
              ? { height: 24, backgroundColor: colors.border.mark }
              : {},
          ]}
        />
      ))}
    </>
  );
});
RulerTicks.displayName = "RulerTicks";

const MoodCheck = () => {
  const { colors } = useTheme();
  const exploreNavigation =
    useNavigation<ExploreStackNavigationProp<keyof ExploreStackParamList>>();
  const insets = useSafeAreaInsets();
  const HEADER_HEIGHT = 60;
  const [currentIndex, setCurrentIndex] = useState(0);

  // Swipe on the avatar steps through the moods, as the old carousel did (left = next, right = back).
  const step = (by: number) =>
    setCurrentIndex((i) => Math.min(emotions.length - 1, Math.max(0, i + by)));
  const swipe = Gesture.Exclusive(
    Gesture.Fling().direction(Directions.LEFT).onEnd(() => runOnJS(step)(1)),
    Gesture.Fling().direction(Directions.RIGHT).onEnd(() => runOnJS(step)(-1)),
  );

  // Mood Intensity State (0-100)
  const [, setMoodIntensity] = useState(50);
  const rulerWidth = width - 40; // Approx ruler track width (paddingHorizontal: 20 * 2)

  // Reanimated shared values
  const activeIntensity = useSharedValue(50);

  const updateMoodState = (val: number) => {
    setMoodIntensity(Math.round(val));
  };

  const panGesture = Gesture.Pan()
    .onStart((event) => {
      let pct = (event.x / rulerWidth) * 100;
      activeIntensity.value = clamp(pct, 0, 100);
      runOnJS(updateMoodState)(activeIntensity.value);
    })
    .onUpdate((event) => {
      let pct = (event.x / rulerWidth) * 100;
      activeIntensity.value = clamp(pct, 0, 100);
    })
    .onEnd(() => {
      runOnJS(updateMoodState)(activeIntensity.value);
    });

  const rIndicatorStyle = useAnimatedStyle(() => {
    return {
      left: `${activeIntensity.value}%`,
    };
  });

  const handleSelect = () => {
    const activeMood = emotions[currentIndex];
    exploreNavigation.navigate("MoodCheckStack", {
      screen: "FollowUpStack",
      params: { mood: activeMood.id },
    });
  };

  const currentEmotion = emotions[currentIndex];
  const currentAccentKey = currentEmotion.accentKey;

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background.canvas }]}
    >
      <SchemeStatusBar />

      {/* Background glow — subtle top wash of the current mood accent on the dark canvas */}
      <Gradient
        colors={[
          withAlpha(colors.accent[currentAccentKey], 0.16),
          colors.background.canvas,
        ]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.6 }}
        style={StyleSheet.absoluteFillObject}
        pointerEvents="none"
      />

      {/* Header — standard back button, no title (matches every other screen). */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 10, height: HEADER_HEIGHT + insets.top },
        ]}
      >
        <IconButton name={icons.back} onPress={() => exploreNavigation.goBack()} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: HEADER_HEIGHT + insets.top + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text variant="h1" color="primary" center style={styles.questionText}>
          How are you feeling{"\n"}today?
        </Text>

        {/* The user's own avatar shows the mood: picking one eases the face into it (with one small body move). */}
        <GestureDetector gesture={swipe}>
          <View style={styles.carouselContainer} accessibilityRole="image" accessibilityLabel={`Your avatar, feeling ${currentEmotion.name.toLowerCase()}`}>
            <MoodAvatarLive mood={currentEmotion.id} size={AVATAR_SIZE} blob={colors.accent[currentAccentKey]} />
          </View>
        </GestureDetector>

        {/* Indicator Text */}
        <View style={styles.feedbackContainer}>
          <Text variant="body" color="secondary">
            I'm Feeling
          </Text>
          <Text variant="title" color={colors.feedback[currentEmotion.feedbackTextKey]}>
            {currentEmotion.name}
          </Text>
        </View>

        {/* Ruler Track (Memoized out of render loop) */}
        <View style={styles.rulerContainer}>
          <View style={styles.rulerTrack}>
            <RulerTicks />
            {/* Active Indicator Line */}
            <Reanimated.View
              style={[
                styles.activeIndicator,
                {
                  // A 4pt bar: a thin mark takes the on-surface cut, not the fill.
                  backgroundColor: colors.accentText[currentAccentKey],
                },
                rIndicatorStyle,
              ]}
            />

            {/* Transparent Overlay for Gestures */}
            <GestureDetector gesture={panGesture}>
              <Reanimated.View style={StyleSheet.absoluteFill} />
            </GestureDetector>
          </View>
        </View>

        {/* Bottom Tabs/Button */}
        <View style={styles.bottomControls}>
          <View
            style={[
              styles.pillContainer,
              { backgroundColor: colors.surface.controlOnPage },
            ]}
          >
            {emotions.map((emo, index) => (
              <TouchableOpacity
                key={emo.id}
                onPress={() => setCurrentIndex(index)}
                style={[
                  styles.moodPill,
                  index === currentIndex && {
                    backgroundColor: colors.accent[emo.accentKey],
                    ...accentEdge(colors, emo.accentKey),
                  },
                ]}
              >
                <Text
                  variant={index === currentIndex ? "label" : "bodySm"}
                  color={
                    index === currentIndex
                      ? colors.accentOn[emo.accentKey]
                      : "secondary"
                  }
                >
                  {emo.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Main CTA */}
        <View style={styles.confirmButton}>
          <Button
            label="Submit"
            onPress={handleSelect}
            accentColor={colors.accent[currentAccentKey]}
            onAccentColor={colors.accentOn[currentAccentKey]}
          />
        </View>
      </ScrollView>
    </View>
  );
};

export default MoodCheck;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.lg,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
  headerTitle: {
    marginTop: 2,
  },
  questionText: {
    marginBottom: height * 0.02,
    lineHeight: 40,
    paddingHorizontal: spacing.lg,
  },
  carouselContainer: {
    height: CAROUSEL_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: height * 0.02,
  },
  feedbackContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: height * 0.015,
  },
  rulerContainer: {
    height: 60,
    width: "100%",
    justifyContent: "center",
    marginBottom: height * 0.025,
    overflow: "hidden",
  },
  rulerTrack: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "flex-end",
    height: 40,
    paddingHorizontal: spacing.lg,
    position: "relative",
  },
  rulerLine: {
    width: 2,
    height: 12,
    borderRadius: 1,
  },
  activeIndicator: {
    position: "absolute",
    left: "50%",
    bottom: 0,
    width: 4,
    height: 50,
    borderRadius: 2,
    marginLeft: -2, // Center it
  },
  bottomControls: {
    alignItems: "center",
    marginBottom: height * 0.025,
  },
  pillContainer: {
    flexDirection: "row",
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
    flexWrap: "wrap",
    justifyContent: "center",
    maxWidth: width - 40,
  },
  moodPill: {
    paddingVertical: spacing.sm,
    paddingHorizontal: Math.max(width * 0.035, 12),
    borderRadius: radius.card,
  },
  confirmButton: {
    marginHorizontal: 32,
    marginTop: height * 0.02,
  },
});
