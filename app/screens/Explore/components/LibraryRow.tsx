import { useNavigation } from "@react-navigation/native";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { LibraryReel } from "../../../api/library/reels";
import PressableScale from "../../../components/PressableScale";
import {
  hitTarget,
  Icon,
  icons,
  radius,
  size,
  space,
  spacing,
  Text,
  useTheme,
} from "../../../design-system";
import { ReelTile, TILE_RATIO } from "../../Academy/Library/Reels/ReelTile";
import { rowReels, useReels } from "../../Academy/Library/Reels/useReels";

const TILE = 118;
const EMPTY = [0, 1, 2];

/** The Library videos themselves, side by side. A tap plays one. */
const LibraryRow: React.FC = () => {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const { reels, failed } = useReels();

  const open = (reel: LibraryReel) =>
    navigation.navigate("LibraryStack", {
      screen: "LibraryVideo",
      params: { techniqueId: reel.techniqueId, tutorialId: reel.tutorialId },
    });
  const seeAll = () =>
    navigation.navigate("LibraryStack", {
      screen: "Library",
      params: { from: "EXPLORE" },
    });

  return (
    <View>
      <View style={styles.head}>
        <Text variant="h3">Library</Text>
        <PressableScale
          onPress={seeAll}
          accessibilityRole="button"
          accessibilityLabel="See all videos"
          style={styles.all}
        >
          <Text variant="body" color="accent">
            See all
          </Text>
          <Icon
            name={icons.chevronRight}
            size={size.iconInline}
            color={colors.text.accent}
          />
        </PressableScale>
      </View>
      {reels || !failed ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={styles.row}
        >
          {reels
            ? rowReels(reels).map((reel) => (
                <ReelTile
                  key={reel.techniqueId}
                  reel={reel}
                  width={TILE}
                  onOpen={open}
                />
              ))
            : EMPTY.map((i) => (
                <View
                  key={i}
                  style={[
                    styles.empty,
                    { backgroundColor: colors.surface.default },
                  ]}
                />
              ))}
        </ScrollView>
      ) : null}
    </View>
  );
};

export default React.memo(LibraryRow);

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  all: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: hitTarget.min,
  },
  bleed: { marginHorizontal: -space.screenX, marginTop: spacing.xs },
  row: { paddingHorizontal: space.screenX, gap: spacing.md },
  empty: { width: TILE, height: TILE * TILE_RATIO, borderRadius: radius.chip },
});
