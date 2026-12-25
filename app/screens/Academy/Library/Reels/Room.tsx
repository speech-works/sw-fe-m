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

/** What is around the video, so that it looks full screen on every phone. */
export const Room: React.FC<{
  techniqueId: string;
  frame: Frame;
  width: number;
  height: number;
  insets: { top: number; bottom: number };
}> = ({ techniqueId, frame, width, height, insets }) => {
  const page = useTheme().colors.background.canvas;
  const room = ROOMS[techniqueId];
  // The wall pictures were made for a video 1024 wide.
  const k = frame.width / 1024;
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
      <Image
        source={room.foot}
        resizeMode="stretch"
        style={[
          styles.layer,
          {
            left: 0,
            top: frame.floor - 56,
            width,
            height: height - frame.floor + 56,
          },
        ]}
        fadeDuration={0}
      />
      <Gradient
        colors={[
          withAlpha(page, 0),
          withAlpha(page, 0.3),
          withAlpha(page, 0.78),
          withAlpha(page, 0.95),
          page,
        ]}
        locations={[0, 0.3, 0.55, 0.75, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[
          styles.layer,
          { left: 0, right: 0, bottom: 0, height: insets.bottom + 210 },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({ layer: { position: "absolute" } });
