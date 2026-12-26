import React from "react";
import Svg, { Path } from "react-native-svg";

import { useTheme, withAlpha } from "../design-system";
import { closed } from "./CallStage/shapes";

const ART = 400;
const LAYERS = [1, 0.8, 0.62, 0.45];
const LAYER_ALPHA = 0.16;
const layer = (share: number, turn: number) =>
  closed(ART / 2, 48, (a) => ((ART * share) / 2) * (0.9 + 0.055 * Math.sin(2 * a + 0.8 + turn) + 0.045 * Math.sin(3 * a - turn)));
const PATHS = LAYERS.map((share, i) => layer(share, i * 0.22));

/** The soft layers from the end of a practice, in one flat colour, centred on a point of the card they sit in. */
export function SoftLayers({ x, y }: { x: number; y: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={ART} height={ART} pointerEvents="none" style={{ position: "absolute", left: x - ART / 2, top: y - ART / 2 }}>
      {PATHS.map((d) => (
        <Path key={d} d={d} fill={withAlpha(colors.accent.info, LAYER_ALPHA)} />
      ))}
    </Svg>
  );
}
