import React, { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Video from "react-native-video";
import { easing } from "../../../../design-system";

const CLIP = require("../../../../assets/library/outro.mp4");
const FADE = 320;

/** The Speechworks card our program videos end with. Loaded during the last part, so it starts at once. */
export const Outro: React.FC<{
  on: boolean;
  paused: boolean;
  still: boolean;
  onDone: () => void;
}> = ({ on, paused, still, onDone }) => {
  const seen = useSharedValue(0);
  // It loads early. If that failed, there is nothing to play when its time comes.
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    if (on && broken) onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, broken]);
  useEffect(() => {
    seen.value = withTiming(on ? 1 : 0, {
      duration: still ? 0 : FADE,
      easing: easing.inOut,
    });
  }, [on, still, seen]);
  const fade = useAnimatedStyle(() => ({ opacity: seen.value }));
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, fade]}
    >
      <Video
        source={CLIP}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        paused={!on || paused}
        ignoreSilentSwitch="ignore"
        onEnd={onDone}
        onError={() => setBroken(true)}
      />
    </Animated.View>
  );
};
