import { useNavigation } from "@react-navigation/native";
import React from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import PressableScale from "../../../components/PressableScale";
import { duration, radius, useTheme } from "../../../design-system";
import { useLibraryWatchedStore } from "../../../stores/libraryWatched";
import { COVERS } from "../../Academy/Library/Reels/covers";
import { SHORT_NAME } from "../../Academy/Library/Reels/cuts";
import { homeReel, useReels } from "../../Academy/Library/Reels/useReels";

const RING = 64;
const FACE = 54;

/** This week's Library video next to your name. The ring is there until you have watched it. */
const NewVideo: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const watched = useLibraryWatchedStore((s) => s.watched);
  const { reels } = useReels();
  const pick = reels ? homeReel(reels, watched) : null;
  if (!pick) return null;
  const { reel, isNew } = pick;
  const name = SHORT_NAME[reel.techniqueId] ?? reel.name;
  return (
    <Animated.View entering={FadeIn.duration(duration.reveal)}>
      <PressableScale
        onPress={() =>
          navigation.navigate("LibraryVideo", {
            techniqueId: reel.techniqueId,
            tutorialId: reel.tutorialId,
          })
        }
        accessibilityRole="button"
        accessibilityLabel={isNew ? `New video: ${name}` : `Video: ${name}`}
      >
        <View
          style={[styles.ring, isNew && { borderColor: colors.accentGraphic }]}
        >
          <Image
            source={COVERS[reel.techniqueId].face}
            style={styles.face}
            fadeDuration={0}
          />
        </View>
      </PressableScale>
    </Animated.View>
  );
};

export default NewVideo;

const styles = StyleSheet.create({
  ring: {
    width: RING,
    height: RING,
    borderRadius: radius.full,
    borderWidth: 2.5,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2 },
});
