import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PipOnEdge, pipEdgeBox } from "../../../../../components/Pip/PipOnEdge";
import type { PipOnEdgeHandle } from "../../../../../components/Pip/PipOnEdge";
import { momentFx } from "../../../../../components/Pip/fx/momentFx";
import type { MomentFxId } from "../../../../../components/Pip/fx/momentFx";
import { closed } from "../../../../../components/CallStage/shapes";
import { duration, easing, radius, spacing, useMotion, useTheme, withAlpha, OnCard } from "../../../../../design-system";

import { placeProps } from "./doneProps";

/**
 * The practice ending's picture (founder pick, 23 Dec 2026: "One sheet"): soft
 * layers, the person's avatar behind the edge of a sheet, and the words and
 * buttons on the sheet. The sheet is as tall as what it holds; the avatar takes
 * the room that is left, once, so he never changes size while someone looks.
 */
export interface DoneStageHandle {
  /** Play a moment where he stands. Resolves when it has finished. */
  play: (moment: MomentFxId) => Promise<void>;
  /** He heard an answer: the same nod for every one. */
  react: () => Promise<void>;
}

interface DoneStageProps {
  /** The page, in the practice's own colour. */
  pageColor: string;
  /** The offer that some people see, above him. */
  top?: React.ReactNode;
  /** `top` is only a button in the corner: he may stand beside it. */
  topInCorner?: boolean;
  /** He is up and ready for a moment. */
  onReady?: () => void;
  /** His widest. Smaller where the sheet will grow, so he keeps one size. */
  pipMax?: number;
  children: React.ReactNode;
}

const PIP_MAX = 290;
/** Below this he would look like a sticker, so he stays away (a tiny screen with very large text). */
const PIP_MIN = 110;
/** Free space over his head. */
const HEAD_ROOM = 16;
/** Beside a corner button the clock bar above gives him air already. */
const CORNER_HEAD_ROOM = 8;
/** Each layer: its width as a share of his, and its turn. */
export const LAYERS = [
  { w: 2.4, turn: 0 },
  { w: 1.95, turn: 0.22 },
  { w: 1.55, turn: 0.44 },
  { w: 1.18, turn: 0.66 },
];
export const LAYER_ALPHA = 0.05;

export const layerPath = (mid: number, r: number, turn: number) =>
  closed(mid, 48, (a) => r * (0.9 + 0.055 * Math.sin(2 * a + 0.8 + turn) + 0.045 * Math.sin(3 * a - turn)));

export const DoneStage = forwardRef<DoneStageHandle, DoneStageProps>(function DoneStage(
  { pageColor, top, topInCorner = false, onReady, pipMax = PIP_MAX, children },
  ref,
) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const [pipSize, setPipSize] = useState<number | null>(null);
  const measured = useRef(false);
  /** Free height over his head, in his widths. */
  const headRoom = useRef(0);
  const onRoom = useCallback(
    (room: number) => {
      if (measured.current || room <= 0) return;
      measured.current = true;
      const perWidth = pipEdgeBox(1000).visible / 1000;
      const fits = Math.floor(Math.min(pipMax, width * 0.72, (room - (topInCorner ? CORNER_HEAD_ROOM : HEAD_ROOM)) / perWidth));
      headRoom.current = room / fits - perWidth;
      setPipSize(fits >= PIP_MIN ? fits : 0);
    },
    [width, pipMax, topInCorner],
  );

  const pip = useRef<PipOnEdgeHandle>(null);
  const alive = useRef(true);
  const readyCb = useRef(onReady);
  readyCb.current = onReady;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const open = useSharedValue(0);
  useEffect(() => {
    if (pipSize === null) return;
    open.value = withTiming(1, { duration: duration.count, easing: easing.out });
    const go = async () => {
      await pip.current?.rise({ quiet: true });
      if (alive.current) readyCb.current?.();
    };
    void go();
  }, [open, pipSize]);

  useImperativeHandle(ref, () => ({
    play: async (moment) => {
      const { effect, spot } = placeProps(await momentFx(moment), headRoom.current);
      if (alive.current) await pip.current?.play(effect, spot);
    },
    react: async () => {
      await pip.current?.react();
    },
  }), []);

  const layersStyle = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ scale: reduced ? 1 : 0.88 + open.value * 0.12 }],
  }));

  const box = pipSize ? pipEdgeBox(pipSize) : null;
  const art = pipSize ? Math.ceil(pipSize * LAYERS[0].w) + 4 : 0;

  return (
    <View style={[styles.page, { backgroundColor: pageColor }]}>
      <View style={[{ paddingTop: insets.top }, topInCorner && styles.corner]} pointerEvents="box-none">
        {top}
      </View>

      {/* A picture only: a screen reader skips it. */}
      <View
        style={[styles.room, topInCorner && { marginTop: insets.top }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(e) => onRoom(e.nativeEvent.layout.height)}
      >
        {pipSize && box ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.layers,
                { width: art, height: art, left: (width - art) / 2, bottom: box.visible * 0.46 - art / 2 },
                layersStyle,
              ]}
            >
              <Svg width={art} height={art}>
                {LAYERS.map((l) => (
                  <Path
                    key={l.w}
                    d={layerPath(art / 2, (pipSize * l.w) / 2, l.turn)}
                    fill={withAlpha(colors.surface.inverse, LAYER_ALPHA)}
                  />
                ))}
              </Svg>
            </Animated.View>
            <PipOnEdge ref={pip} size={pipSize} clipBelow={radius.pill + 2} />
          </>
        ) : null}
      </View>

      <View style={[styles.sheet, { backgroundColor: colors.surface.elevated, maxHeight: height - insets.top - spacing["3xl"] }]}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          bounces={false}
          showsVerticalScrollIndicator={false}
          style={styles.scroll}
          contentContainerStyle={[styles.sheetBody, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md }]}
        >
          <OnCard>{children}</OnCard>
        </ScrollView>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  page: { flex: 1, overflow: "hidden" },
  corner: { position: "absolute", top: 0, left: 0, zIndex: 1 },
  room: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  layers: { position: "absolute" },
  sheet: {
    borderTopLeftRadius: radius.pill,
    borderTopRightRadius: radius.pill,
    overflow: "hidden",
  },
  scroll: { flexGrow: 0 },
  sheetBody: { paddingTop: spacing["3xl"], paddingHorizontal: spacing["2xl"], gap: spacing["2xl"] },
});
