import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { UserAvatar } from "../../../components/UserAvatar";
import { useTheme, withAlpha } from "../../../design-system";
import type { AvatarManifest } from "../../../types/avatar";
import { LAYERS, LAYER_ALPHA, layerPath } from "../../Academy/DailyPractice/components/DonePractice/DoneStage";

/** The figure's width as a share of the space it stands in. */
const FILL = 0.94;

/**
 * The avatar on a page of its own backdrop colour. It stays here while the
 * person picks, so every choice is seen on the avatar at once.
 */
export const StudioStage: React.FC<{
  draft: AvatarManifest;
  width: number;
  height: number;
  /** Space the clock bar takes at the top. */
  top: number;
  /** How far the panel below covers this page. */
  covered: number;
}> = ({ draft, width, height, top, covered }) => {
  const { colors } = useTheme();
  const side = Math.floor(Math.min((height - top - covered) * FILL, width * 0.8));
  const art = side * LAYERS[0].w;

  return (
    <View style={{ height, backgroundColor: draft.colors.bg, overflow: "hidden" }}>
      <View
        pointerEvents="none"
        style={{ position: "absolute", width: art, height: art, left: (width - art) / 2, top: height - covered - side / 2 - art / 2 }}
      >
        <Svg width={art} height={art}>
          {LAYERS.map((l) => (
            <Path key={l.w} d={layerPath(art / 2, (side * l.w) / 2, l.turn)} fill={withAlpha(colors.surface.inverse, LAYER_ALPHA)} />
          ))}
        </Svg>
      </View>
      <View style={[styles.person, { left: (width - side) / 2, bottom: covered }]}>
        <UserAvatar manifest={draft} size={side} shape="edge" animate />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  person: { position: "absolute" },
});
