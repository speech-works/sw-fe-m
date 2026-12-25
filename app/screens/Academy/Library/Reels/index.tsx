import { useNavigation, useRoute } from "@react-navigation/native";
import React from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { LibraryReel } from "../../../../api/library/reels";
import {
  ErrorState,
  IconButton,
  icons,
  Page,
  space,
  spacing,
  Spinner,
} from "../../../../design-system";
import {
  LibStackNavigationProp,
  LibStackRouteProp,
} from "../../../../navigators/stacks/ExploreStack/LibraryStack/types";
import { ANALYTICS_EVENTS } from "../../../../util/analytics/analyticsEvents";
import { track } from "../../../../util/analytics/postHog";
import { ReelTile } from "./ReelTile";
import { useReels } from "./useReels";

const COLUMNS = 3;

/** The Library: every video that has opened, and the day the next one opens. */
const Reels = () => {
  const navigation = useNavigation<LibStackNavigationProp<"Library">>();
  const { from } = useRoute<LibStackRouteProp<"Library">>().params ?? {};
  const { width } = useWindowDimensions();
  const { reels, failed, load } = useReels();

  const goBack = () => {
    if (from === "HOME") navigation.navigate("Home" as never);
    else if (from === "EXPLORE" || !navigation.canGoBack())
      navigation.navigate("Explore" as never);
    else navigation.goBack();
  };

  const open = (reel: LibraryReel) => {
    track(ANALYTICS_EVENTS.LIBRARY_TECHNIQUE_STARTED, {
      techniqueId: reel.techniqueId,
      techniqueName: reel.name,
      mode: "TUTORIAL",
    });
    navigation.navigate("LibraryVideo", {
      techniqueId: reel.techniqueId,
      tutorialId: reel.tutorialId,
    });
  };

  const tile = Math.floor(
    (width - space.screenX * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS,
  );

  return (
    <Page
      title="Library"
      onBack={goBack}
      right={
        <IconButton
          name={icons.menu}
          onPress={() => navigation.navigate("AllTechniques")}
          accessibilityLabel="All techniques"
        />
      }
    >
      {reels ? (
        <View style={styles.grid}>
          {reels.map((reel) => (
            <ReelTile
              key={reel.techniqueId}
              reel={reel}
              width={tile}
              onOpen={open}
            />
          ))}
        </View>
      ) : failed ? (
        <ErrorState
          title="The Library did not load"
          message="Check your connection and try again."
          onRetry={load}
        />
      ) : (
        <Spinner />
      )}
    </Page>
  );
};

export default Reels;

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: spacing.md,
    rowGap: spacing.xl,
  },
});
