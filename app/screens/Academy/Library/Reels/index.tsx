import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { LibraryReel } from "../../../../api/library/reels";
import {
  ErrorState,
  haptics,
  icons,
  Page,
  space,
  spacing,
  Spinner,
  TabDock,
  TabDockItem,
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
const VIDEOS = "videos";
const PRACTICE = "practice";

const TABS: TabDockItem[] = [
  { key: VIDEOS, label: "Videos", icon: icons.play },
  { key: PRACTICE, label: "Practice", icon: icons.spokeUp },
];

/** The Library: every video that has opened, and the day the next one opens. */
const Reels = () => {
  const navigation = useNavigation<LibStackNavigationProp<"Library">>();
  const { from } = useRoute<LibStackRouteProp<"Library">>().params ?? {};
  const { width } = useWindowDimensions();
  const { reels, failed, load } = useReels();
  const [kind, setKind] = useState(VIDEOS);
  const practice = kind === PRACTICE;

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
      mode: practice ? "EXERCISE" : "TUTORIAL",
    });
    navigation.navigate("LibraryVideo", {
      techniqueId: reel.techniqueId,
      tutorialId: reel.tutorialId,
      practice,
    });
  };

  const tile = Math.floor(
    (width - space.screenX * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS,
  );

  return (
    <>
      <Page
        title={practice ? "Practice" : "Library"}
        onBack={goBack}
        tabBarSafe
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
      {reels ? (
        <TabDock
          items={TABS}
          activeKey={kind}
          onSelect={(key) => {
            haptics.selection();
            setKind(key);
          }}
          fitContent
          accessibilityLabel="Library tabs"
        />
      ) : null}
    </>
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
