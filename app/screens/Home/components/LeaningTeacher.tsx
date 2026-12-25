import React, { useEffect, useState } from "react";
import { Image, ImageSourcePropType, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Icon, icons, useOnScreen, useTheme } from "../../../design-system";

/** The picture sheet from scripts/library-avatar: 50 frames, 10 by 5, 25 a second, the end glides into the start. */
const FRAMES = 50;
const COLUMNS = 10;
const LOOP_MS = 2000;
const LOOPS = 3;

const W = 56;
const H = 64;
const TILE = { left: 2.7, top: 12, size: 50.9, radius: 16 };
const PLAY = 20;

interface LeaningTeacherProps {
  sheet: ImageSourcePropType;
  /** Not watched yet: the tile is orange and the teacher moves for a moment. */
  isNew: boolean;
}

/** The teacher leans out of a tile. Moves for a few seconds when you open the screen, then rests. */
const LeaningTeacher: React.FC<LeaningTeacherProps> = ({ sheet, isNew }) => {
  const { colors } = useTheme();
  const still = useReducedMotion();
  const visible = useOnScreen();
  const [ready, setReady] = useState(false);
  const at = useSharedValue(0);

  useEffect(() => {
    if (!ready || !visible || still || !isNew) return;
    at.value = 0;
    at.value = withTiming(FRAMES * LOOPS, {
      duration: LOOP_MS * LOOPS,
      easing: Easing.linear,
    });
    return () => {
      cancelAnimation(at);
      at.value = 0;
    };
  }, [ready, visible, still, isNew, sheet, at]);

  const move = useAnimatedStyle(() => {
    const n = Math.floor(at.value) % FRAMES;
    return {
      transform: [
        { translateX: -(n % COLUMNS) * W },
        { translateY: -Math.floor(n / COLUMNS) * H },
      ],
    };
  });

  return (
    <View style={styles.box}>
      <View
        style={[
          styles.tile,
          {
            backgroundColor: isNew
              ? colors.action.primary
              : colors.surface.control,
          },
        ]}
      />
      <View style={styles.window}>
        <Animated.View style={[styles.sheet, move]}>
          <Image
            source={sheet}
            style={styles.sheet}
            fadeDuration={0}
            onLoad={() => setReady(true)}
          />
        </Animated.View>
      </View>
      <View style={[styles.play, { backgroundColor: colors.surface.inverse }]}>
        <Icon name={icons.play} size={10} color={colors.text.onInverse} />
      </View>
    </View>
  );
};

export default LeaningTeacher;

const styles = StyleSheet.create({
  // The head may reach a little above the greeting without pushing the page down.
  box: { width: W, height: H, marginTop: -6, marginBottom: -10 },
  tile: {
    position: "absolute",
    left: TILE.left,
    top: TILE.top,
    width: TILE.size,
    height: TILE.size,
    borderRadius: TILE.radius,
  },
  window: { width: W, height: H, overflow: "hidden" },
  sheet: { width: W * COLUMNS, height: (H * FRAMES) / COLUMNS },
  play: {
    position: "absolute",
    left: (W - PLAY) / 2,
    top: 39,
    width: PLAY,
    height: PLAY,
    borderRadius: PLAY / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
