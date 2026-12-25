import { useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import { Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { getLibraryReels, LibraryReel } from "../../../../api/library/reels";
import PressableScale from "../../../../components/PressableScale";
import { ErrorState, IconButton, icons, Page, radius, space, spacing, Spinner, Text } from "../../../../design-system";
import { LibStackNavigationProp, LibStackRouteProp } from "../../../../navigators/stacks/ExploreStack/LibraryStack/types";
import { ANALYTICS_EVENTS } from "../../../../util/analytics/analyticsEvents";
import { track } from "../../../../util/analytics/postHog";
import { PARTS, SHORT_NAME, TALL } from "./cuts";
import { opensLine } from "./opensLine";

const COLUMNS = 3;
const TILE_RATIO = 1.4;
const NEXT_BLUR = 14;

/** The Library: every video that has opened, and the day the next one opens. */
const Reels = () => {
  const navigation = useNavigation<LibStackNavigationProp<"Library">>();
  const { from } = useRoute<LibStackRouteProp<"Library">>().params ?? {};
  const isFocused = useIsFocused();
  const { width } = useWindowDimensions();
  const [reels, setReels] = useState<LibraryReel[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    getLibraryReels()
      .then((all) => setReels(all.filter((r) => PARTS[r.techniqueId])))
      .catch(() => setFailed(true));
  }, []);
  // A new one may have opened since the last look.
  useEffect(() => {
    if (isFocused) load();
  }, [isFocused, load]);

  const goBack = () => {
    if (from === "HOME") navigation.navigate("Home" as never);
    else if (from === "EXPLORE" || !navigation.canGoBack()) navigation.navigate("Explore" as never);
    else navigation.goBack();
  };

  const open = (reel: LibraryReel) => {
    track(ANALYTICS_EVENTS.LIBRARY_TECHNIQUE_STARTED, {
      techniqueId: reel.techniqueId,
      techniqueName: reel.name,
      mode: "TUTORIAL",
    });
    navigation.navigate("LibraryVideo", { techniqueId: reel.techniqueId, tutorialId: reel.tutorialId });
  };

  const tile = Math.floor((width - space.screenX * 2 - spacing.md * (COLUMNS - 1)) / COLUMNS);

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
          {reels.map((reel) => {
            const name = SHORT_NAME[reel.techniqueId] ?? reel.name;
            const when = reel.opensOn ? opensLine(reel.opensOn) : null;
            return (
              <PressableScale
                key={reel.techniqueId}
                disabled={!!when}
                onPress={() => open(reel)}
                accessibilityRole="button"
                accessibilityState={{ disabled: !!when }}
                accessibilityLabel={when ? `${name}. ${when}` : name}
                style={{ width: tile }}
              >
                <View style={[styles.picture, { width: tile, height: tile * TILE_RATIO }]}>
                  <Image
                    source={PARTS[reel.techniqueId][0].still}
                    // The 4:5 ones have an old logo on the wall: they sit lower, so it is cut off.
                    style={[styles.still, { width: tile, height: tile * (TALL.has(reel.techniqueId) ? TILE_RATIO : 1.62) }]}
                    resizeMode="cover"
                    blurRadius={when ? NEXT_BLUR : 0}
                  />
                </View>
                <Text variant="caption" color="primary" numberOfLines={2} style={styles.name}>
                  {name}
                </Text>
                {when ? (
                  <Text variant="caption" color="accent">
                    {when}
                  </Text>
                ) : null}
              </PressableScale>
            );
          })}
        </View>
      ) : failed ? (
        <ErrorState title="The Library did not load" message="Check your connection and try again." onRetry={load} />
      ) : (
        <Spinner />
      )}
    </Page>
  );
};

export default Reels;

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: spacing.xl },
  picture: { borderRadius: radius.chip, overflow: "hidden" },
  still: { position: "absolute", left: 0, bottom: 0 },
  name: { marginTop: spacing.sm },
});
