import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { LibraryReel } from "../../../../api/library/reels";
import PressableScale from "../../../../components/PressableScale";
import { radius, spacing, Text } from "../../../../design-system";
import { videoAddress } from "./address";
import { COVERS } from "./covers";
import { SHORT_NAME } from "./cuts";
import { opensLine } from "./opensLine";

export const TILE_RATIO = 1.42;
const NEXT_BLUR = 14;

/** One video: its picture and name. The next one is blurred and says when it opens. */
export const ReelTile: React.FC<{
  reel: LibraryReel;
  width: number;
  onOpen: (reel: LibraryReel) => void;
}> = ({ reel, width, onOpen }) => {
  const name = SHORT_NAME[reel.techniqueId] ?? reel.name;
  const when = reel.opensOn ? opensLine(reel.opensOn) : null;
  return (
    <PressableScale
      disabled={!!when}
      onPressIn={() => {
        videoAddress(reel.tutorialId).catch(() => {});
      }}
      onPress={() => onOpen(reel)}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!when }}
      accessibilityLabel={when ? `${name}. ${when}` : name}
      style={{ width }}
    >
      <View style={styles.picture}>
        <Image
          source={COVERS[reel.techniqueId].cover}
          style={{ width, height: width * TILE_RATIO }}
          blurRadius={when ? NEXT_BLUR : 0}
        />
      </View>
      <Text
        variant="caption"
        color="primary"
        numberOfLines={2}
        style={styles.name}
      >
        {name}
      </Text>
      {when ? (
        <Text variant="caption" color="accent">
          {when}
        </Text>
      ) : null}
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  picture: { borderRadius: radius.chip, overflow: "hidden" },
  name: { marginTop: spacing.sm },
});
