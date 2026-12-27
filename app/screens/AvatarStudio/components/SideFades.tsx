import React from "react";
import { StyleSheet } from "react-native";
import { Gradient, space } from "../../../design-system";

/** How far a dot takes to melt away before the page margin. */
const MELT = 28;
const WIDTH = space.screenX + MELT;

/**
 * Laid over a row that scrolls sideways: what rolls out melts away before the
 * page margin, so nothing is ever cut by the edge of the screen.
 */
export const SideFades: React.FC<{ left?: boolean; right?: boolean }> = ({ left, right }) => (
  <>
    {left ? (
      <Gradient token="canvasFade" start={{ x: 1, y: 0 }} end={{ x: space.screenX / WIDTH, y: 0 }} style={[styles.side, styles.left]} pointerEvents="none" />
    ) : null}
    {right ? (
      <Gradient token="canvasFade" start={{ x: 0, y: 0 }} end={{ x: MELT / WIDTH, y: 0 }} style={[styles.side, styles.right]} pointerEvents="none" />
    ) : null}
  </>
);

const styles = StyleSheet.create({
  side: { position: "absolute", top: 0, bottom: 0, width: WIDTH },
  left: { left: 0 },
  right: { right: 0 },
});
