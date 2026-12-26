import React from "react";
import { Image, ImageSourcePropType, StyleSheet, View } from "react-native";
import { Gradient, useTheme, withAlpha } from "../../../../design-system";
import { Frame } from "./frame";
import { ROOMS } from "./rooms";

/** One frame of the video, exactly where the video is. */
export const VideoStill: React.FC<{
  source: ImageSourcePropType;
  frame: Frame;
}> = ({ source, frame }) => (
  <Image
    source={source}
    resizeMode="stretch"
    style={[
      styles.layer,
      { left: frame.x, top: frame.y, width: frame.width, height: frame.height },
    ]}
    fadeDuration={0}
  />
);

/** Keeps the clock and the back arrow readable. */
export const TopShade: React.FC<{ height: number }> = ({ height }) => {
  const page = useTheme().colors.background.canvas;
  return (
    <Gradient
      pointerEvents="none"
      colors={[withAlpha(page, 0.6), withAlpha(page, 0.4), withAlpha(page, 0)]}
      locations={[0, 0.5, 1]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={[styles.layer, { left: 0, right: 0, top: 0, height }]}
    />
  );
};

/**
 * The picture below starts on the video's own last rows, already out of focus,
 * so no edge shows where the video ends. Sizes for a video 1024 wide.
 */
const FOOT = { wide: { over: 40, below: 300 }, tall: { over: 96, below: 600 } };

/** Place from the top, and how dark. It grows slowly and never gets black, so the room goes on to the end of the screen. */
const DARKER = [
  [0, 0],
  [0.2, 0.05],
  [0.4, 0.2],
  [0.6, 0.42],
  [0.8, 0.6],
  [1, 0.72],
] as const;

/** What is around the video, so that it looks full screen on every phone. */
export const Room: React.FC<{
  techniqueId: string;
  frame: Frame;
  /** Of the screen. */
  height: number;
  insets: { top: number; bottom: number };
}> = ({ techniqueId, frame, height, insets }) => {
  const page = useTheme().colors.background.canvas;
  const room = ROOMS[techniqueId];
  // The wall pictures were made for a video 1024 wide.
  const k = frame.width / 1024;
  const foot = room.top ? FOOT.wide : FOOT.tall;
  /** Real video down to the last row: nothing to add. */
  const filled = frame.y + frame.height >= height - 1;
  /** The captions of a tall video are in the picture, so the dark stays below them. */
  const dark = insets.bottom + (room.top ? 190 : 60);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {room.fix ? (
        <Image
          source={room.fix}
          style={[
            styles.layer,
            {
              left: frame.x,
              top: frame.y,
              width: frame.width,
              height: 170 * k,
            },
          ]}
          fadeDuration={0}
        />
      ) : null}
      {room.top ? (
        <Image
          source={room.top}
          style={[
            styles.layer,
            {
              left: frame.x,
              top: frame.y - 620 * k,
              width: frame.width,
              height: 680 * k,
            },
          ]}
          fadeDuration={0}
        />
      ) : null}
      {filled ? null : (
        <Image
          source={room.foot}
          resizeMode="stretch"
          style={[
            styles.layer,
            {
              left: frame.x,
              top: frame.y + frame.height - foot.over * k,
              width: frame.width,
              height: (foot.over + foot.below) * k,
            },
          ]}
          fadeDuration={0}
        />
      )}
      <Gradient
        colors={
          DARKER.map(([, dark]) => withAlpha(page, dark)) as [
            string,
            string,
            ...string[],
          ]
        }
        locations={DARKER.map(([at]) => at) as [number, number, ...number[]]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.layer, { left: 0, right: 0, bottom: 0, height: dark }]}
      />
    </View>
  );
};

const styles = StyleSheet.create({ layer: { position: "absolute" } });
