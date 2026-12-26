import { useNavigation } from "@react-navigation/native";
import React from "react";
import Animated, { FadeIn } from "react-native-reanimated";
import PressableScale from "../../../components/PressableScale";
import { duration } from "../../../design-system";
import { useLibraryWatchedStore } from "../../../stores/libraryWatched";
import { videoAddress } from "../../Academy/Library/Reels/address";
import { COVERS } from "../../Academy/Library/Reels/covers";
import { SHORT_NAME } from "../../Academy/Library/Reels/cuts";
import { homeReel, useReels } from "../../Academy/Library/Reels/useReels";
import LeaningTeacher from "./LeaningTeacher";

/** This week's Library video next to your name. Orange and moving until you have watched it. */
const NewVideo: React.FC = () => {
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
        onPressIn={() => {
          videoAddress(reel.tutorialId).catch(() => {});
        }}
        onPress={() =>
          navigation.navigate("LibraryVideo", {
            techniqueId: reel.techniqueId,
            tutorialId: reel.tutorialId,
          })
        }
        accessibilityRole="button"
        accessibilityLabel={isNew ? `New video: ${name}` : `Video: ${name}`}
      >
        <LeaningTeacher sheet={COVERS[reel.techniqueId].avatar} isNew={isNew} />
      </PressableScale>
    </Animated.View>
  );
};

export default NewVideo;
