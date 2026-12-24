import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import PressableScale from "../../../../../components/PressableScale";
import {
  Icon,
  Sheet,
  Text,
  duration,
  radius,
  space,
  spacing,
  spring,
  useTheme,
} from "../../../../../design-system";
import type { HomePriorityCard } from "../../../../../api/homeCards";
import { resolveAccent } from "./accent";
import { backPath } from "./folderPath";
import { GrowingPage, RestingWords, type PageRect } from "./PageCover";
import { FoldedPage } from "./Pages";
import { safeIcon } from "./safeIcon";

/** More pages than this would not fit above the pocket on a small phone. */
export const MAX_PAGES = 4;

/** How much of a page shows above the one in front of it. */
const STEP = 94;
const PAGE_H = 150;
/** The folder's front, under the pages. It runs on under the home bar. */
const POCKET = 22;
const UNDER_HOME_BAR = 120;
/** The resting tilt of each page, nearest first. The nearest stands straight. */
const TILT = [0, 0.9, -1.2, 0.8];
/** The sheet slides up first, then the pages rise, the furthest one first. */
const RISE_AFTER = duration.fast;
const RISE_STEP = 90;

/** Where a page rests in the window, and how it leans. */
type Rest = PageRect & { tilt: number; iconY: number };

interface PageProps {
  card: HomePriorityCard;
  /** 0 is the nearest page. */
  depth: number;
  count: number;
  width: number;
  picked: boolean;
  onPress: (rest: Rest) => void;
}

const FolderPage: React.FC<PageProps> = ({ card, depth, count, width, picked, onPress }) => {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const accent = resolveAccent(card.accent, colors);
  const icon = safeIcon(card.icon);
  /** From the bottom of the pocket to where this page rests. */
  const travel = (depth + 1) * STEP;
  const rise = useSharedValue(reduced ? 1 : 0);
  const ref = useRef<View>(null);

  useEffect(() => {
    if (!reduced) rise.value = withDelay(RISE_AFTER + (count - 1 - depth) * RISE_STEP, withSpring(1, spring.gentle));
  }, [reduced, rise, count, depth]);

  const tilt = TILT[depth] ?? 0;
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateY: (1 - rise.value) * travel },
      { rotate: `${tilt * rise.value}deg` },
    ],
  }));

  const press = () =>
    ref.current?.measureInWindow((x, y, w, h) =>
      // A tilted page measures a little larger than it is. Its middle does not move.
      onPress({
        x: x + (w - width) / 2,
        y: y + (h - PAGE_H) / 2,
        width,
        height: PAGE_H,
        tilt: reduced ? 0 : tilt,
        iconY: STEP / 2,
      }),
    );

  return (
    <Animated.View ref={ref} style={[styles.page, { top: (count - 1 - depth) * STEP, width }, move]}>
      <PressableScale
        onPress={press}
        disabled={picked}
        haptic
        accessibilityRole="button"
        accessibilityLabel={[card.line1, card.line2].filter(Boolean).join(". ")}
        style={StyleSheet.absoluteFill}
      >
        <FoldedPage width={width} height={PAGE_H} accent={accent} scale={1.5} />
        <View style={styles.row}>
          <View style={styles.words}>
            <RestingWords card={card} ink={accent.ink} />
          </View>
          {icon ? <Icon name={icon} size={40} color={accent.ink} /> : null}
        </View>
      </PressableScale>
    </Animated.View>
  );
};

/** The folder's inside. Mounted with the sheet, so every opening plays once. */
const OpenFolder: React.FC<{ cards: HomePriorityCard[]; backPanel: string; picked: boolean; onPick: (card: HomePriorityCard, rest: Rest) => void }> = ({
  cards,
  backPanel,
  picked,
  onPick,
}) => {
  const { colors, elevation, scheme } = useTheme();
  const { width } = useWindowDimensions();

  const pocketTop = cards.length * STEP;
  const backTop = pocketTop - STEP * 1.45;
  const backHeight = STEP * 1.45 + POCKET + UNDER_HOME_BAR;
  const inset = space.screenX + spacing.md;

  return (
    <View>
      <Text variant="h2" style={styles.title}>
        For you
      </Text>
      <View style={{ height: pocketTop + POCKET }}>
        <Svg width={width} height={backHeight} style={[styles.back, { top: backTop }]} pointerEvents="none">
          <Path d={backPath(width, backHeight)} fill={backPanel} />
        </Svg>
        {[...cards].reverse().map((card, i) => (
          <View key={card.key} style={[StyleSheet.absoluteFill, { left: inset }]} pointerEvents="box-none">
            <FolderPage
              card={card}
              depth={cards.length - 1 - i}
              count={cards.length}
              width={width - 2 * inset}
              picked={picked}
              onPress={(rest) => onPick(card, rest)}
            />
          </View>
        ))}
        <View
          style={[
            styles.pocket,
            {
              top: pocketTop,
              // The front must part from the back panel behind it: white on the grey sheet.
              backgroundColor: scheme === "dark" ? colors.surface.control : colors.surface.nestedCard,
              borderColor: colors.border.strong,
            },
            elevation.e2,
          ]}
        />
      </View>
    </View>
  );
};

export interface FolderSheetProps {
  visible: boolean;
  /** The nearest card first, as the folder on Home draws them. */
  cards: HomePriorityCard[];
  backPanel: string;
  /** True when the card opens a screen, so its page grows into it. */
  leads: (card: HomePriorityCard) => boolean;
  /** `covered`: the page now fills the phone and the folder can go unseen. */
  onPick: (card: HomePriorityCard, covered: boolean) => void;
  onClose: () => void;
  /** Runs once the sheet has gone. Navigate from HERE, never from `onPick`. */
  onDismissed: () => void;
}

/** The folder on Home, open: every card in it stands up and can be tapped. */
export const FolderSheet: React.FC<FolderSheetProps> = ({
  visible,
  cards,
  backPanel,
  leads,
  onPick,
  onClose,
  onDismissed,
}) => {
  const reduced = useReducedMotion();
  const [growing, setGrowing] = useState<{ card: HomePriorityCard; rest: Rest } | null>(null);

  const pick = useCallback(
    (card: HomePriorityCard, rest: Rest) => {
      if (reduced || !leads(card)) onPick(card, false);
      else setGrowing((g) => g ?? { card, rest });
    },
    [leads, onPick, reduced],
  );
  const dismissed = useCallback(() => {
    setGrowing(null);
    onDismissed();
  }, [onDismissed]);

  return (
    <Sheet
      visible={visible}
      // Once a page is growing there is no way back: the tap has been made.
      onClose={growing ? noop : onClose}
      onDismissed={dismissed}
      contentStyle={styles.sheet}
      overlay={
        growing ? (
          <GrowingPage card={growing.card} from={growing.rest} onFull={() => onPick(growing.card, true)} />
        ) : null
      }
    >
      <OpenFolder cards={cards} backPanel={backPanel} picked={!!growing} onPick={pick} />
    </Sheet>
  );
};

const noop = () => {};

const styles = StyleSheet.create({
  sheet: { paddingHorizontal: 0, overflow: "hidden" },
  title: { paddingHorizontal: space.screenX, marginBottom: spacing.xl },
  back: { position: "absolute", left: 0 },
  page: { position: "absolute", left: 0, height: PAGE_H },
  row: { height: STEP, flexDirection: "row", alignItems: "center", gap: spacing.md, paddingLeft: spacing.xl, paddingRight: spacing["3xl"] },
  words: { flex: 1 },
  pocket: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -UNDER_HOME_BAR,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
