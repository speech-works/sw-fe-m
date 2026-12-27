import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useRef } from "react";

import { resolveTutorialId } from "../../../../../api/library";
import { MoodFUStackNavigationProp } from "../../../../../navigators/stacks/ExploreStack/MoodCheckStack/FollowUpStack/types";
import { showErrorBottomSheet } from "../../../../../util/functions/bottomSheet";
import { PARTS } from "../../../Library/Reels/cuts";

/**
 * Opens the Library video of a suggested technique. A suggestion does not carry
 * the tutorial id, so it is asked for first. One tap opens one video, and
 * nothing opens or complains once the person has gone somewhere else.
 */
export function useOpenTechniqueVideo() {
  const navigation = useNavigation<MoodFUStackNavigationProp<"FollowUp">>();
  const opening = useRef(false);
  /** Goes up when they leave this screen, so an old answer cannot act after they came back. */
  const visit = useRef(0);
  useEffect(
    () =>
      navigation.addListener("blur", () => {
        visit.current += 1;
        opening.current = false;
      }),
    [navigation],
  );

  return useCallback(
    async (techniqueId: string) => {
      if (opening.current) return;
      opening.current = true;
      const asked = visit.current;
      const here = () => asked === visit.current && navigation.isFocused();
      try {
        // LibraryVideo cannot draw a technique that has no cut video.
        if (!PARTS[techniqueId]) throw new Error(`No video for ${techniqueId}`);
        const tutorialId = await resolveTutorialId(techniqueId);
        if (here())
          navigation.navigate("LibraryVideo", { techniqueId, tutorialId });
      } catch (error) {
        console.error("Failed to open the technique video", error);
        if (here())
          showErrorBottomSheet(
            "The video did not load",
            "Check your connection and try again.",
          );
      } finally {
        if (asked === visit.current) opening.current = false;
      }
    },
    [navigation],
  );
}
