import React from "react";
import { Image, StyleSheet, View } from "react-native";
import PressableScale from "../../../components/PressableScale";
import type { PreviewStory } from "../../../constants/previewStories";
import { Icon, icons, radius, size, spacing, Text } from "../../../design-system";

const INK = "#1C1B21", WHITE = "#FFFFFF";

/** The way into the free preview story on the program page: the story's own picture, two short lines, and a play sign. */
export const StoryCard: React.FC<{ story: PreviewStory; onPress: () => void }> = ({ story, onPress }) => {
  const ink = story.light ? INK : WHITE;
  const long = `About ${story.minutes} ${story.minutes === 1 ? "minute" : "minutes"}`;
  return (
    <PressableScale
      scaleTo={0.98}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Play the free story. ${long}.`}
      style={[styles.card, { backgroundColor: story.color }]}
    >
      <View style={styles.art}>
        <Image source={story.art} style={styles.picture} resizeMode="cover" accessible={false} />
      </View>
      <View style={styles.words}>
        <Text variant="title" color={ink} maxFontSizeMultiplier={1.3}>
          Play the free story
        </Text>
        <Text variant="bodySm" color={ink} maxFontSizeMultiplier={1.3}>
          {long}
        </Text>
      </View>
      <View style={[styles.play, { backgroundColor: ink }]}>
        <Icon name={icons.play} size={size.iconSm} color={story.light ? WHITE : INK} />
      </View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", borderRadius: radius.card, overflow: "hidden", minHeight: 96, paddingRight: spacing.md, gap: spacing.sm },
  // The picture stands on the card's bottom edge, also when larger text makes the card taller.
  art: { width: 114, alignSelf: "stretch", justifyContent: "flex-end" },
  picture: { width: 114, height: 96 },
  words: { flex: 1, gap: 2, paddingVertical: spacing.sm },
  play: { width: 40, height: 40, borderRadius: radius.full, alignItems: "center", justifyContent: "center" },
});
