import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { create } from "zustand";
import type { HomePriorityCard } from "../../../../../api/homeCards";
import { Icon, Text, duration, easing, radius, spacing, useTheme } from "../../../../../design-system";
import { resolveAccent } from "./accent";
import { safeIcon } from "./safeIcon";

/**
 * A page from the folder grows until it fills the phone, then the screen it
 * leads to appears from under it.
 *
 * It takes two layers. The folder is a native Modal, so the page can only grow
 * INSIDE that window (`GrowingPage`), and moving to another screen while the
 * window is still up can freeze touch on iOS. So once the page fills the phone,
 * the same picture is put up in the app itself (`PageCoverHost`), the folder
 * goes unseen, the new screen opens under the cover, and the cover fades.
 */

export interface PageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const GROW = duration.slow + duration.fast;
/** How long the new screen has to get ready under the cover. */
const HOLD = duration.base;
const LONGEST = 1500;

const BIG_ICON = 120;
/** The page's own icon size and corner, which the growing page starts from. */
const SMALL_ICON = 40;
/** From the page's edges to its icon: see `row` in FolderSheet. */
const ICON_RIGHT = spacing["3xl"];
const WORDS_GAP = spacing.lg;
/** Room the words take under the icon, so the two sit in the middle together. */
const WORDS_H = 64;
/** The page's white frame, at the size the folder draws it. */
const FRAME = 3.75;

const Words: React.FC<{ card: HomePriorityCard; ink: string }> = ({ card, ink }) => (
  <>
    <Text variant="h1" color={ink} style={styles.centred} numberOfLines={2} maxFontSizeMultiplier={1.1}>
      {card.line1}
    </Text>
    {card.line2 ? (
      <Text variant="body" color={ink} style={styles.centred} numberOfLines={2} maxFontSizeMultiplier={1.1}>
        {card.line2}
      </Text>
    ) : null}
  </>
);

/** The words as they stand on a page in the folder. */
export const RestingWords: React.FC<{ card: HomePriorityCard; ink: string }> = ({ card, ink }) => (
  <View>
    <Text variant="eyebrow" color={ink} numberOfLines={1} maxFontSizeMultiplier={1}>
      {card.label}
    </Text>
    <Text variant="h2" color={ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>
      {card.line1}
    </Text>
    {card.line2 ? (
      <Text variant="bodySm" color={ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>
        {card.line2}
      </Text>
    ) : null}
  </View>
);

/** `from` is where the page rests. Without it the page is drawn already full. */
const PageFace: React.FC<{
  card: HomePriorityCard;
  from?: PageRect & { tilt: number; iconY: number };
  onFull?: () => void;
}> = ({ card, from, onFull }) => {
  const { colors } = useTheme();
  const { width: W, height: H } = useWindowDimensions();
  const accent = resolveAccent(card.accent, colors);
  const icon = safeIcon(card.icon);
  const p = useSharedValue(from ? 0 : 1);
  const onFullRef = useRef(onFull);
  onFullRef.current = onFull;

  useEffect(() => {
    if (!from) return;
    const full = () => onFullRef.current?.();
    p.value = withTiming(1, { duration: GROW, easing: easing.inOut }, (done) => {
      if (done) runOnJS(full)();
    });
    // Plays once, from where the page was when it was tapped.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const r = from ?? { x: 0, y: 0, width: W, height: H, tilt: 0, iconY: 0 };
  const page = useAnimatedStyle(() => ({
    left: interpolate(p.value, [0, 1], [r.x, 0]),
    top: interpolate(p.value, [0, 1], [r.y, 0]),
    width: interpolate(p.value, [0, 1], [r.width, W]),
    height: interpolate(p.value, [0, 1], [r.height, H]),
    borderRadius: interpolate(p.value, [0, 1], [radius.input, 0]),
    borderWidth: interpolate(p.value, [0, 0.5], [FRAME, 0], "clamp"),
    transform: [{ rotate: `${r.tilt * (1 - p.value)}deg` }],
  }));

  const fullIconTop = (H - BIG_ICON - WORDS_GAP - WORDS_H) / 2;
  const glyph = useAnimatedStyle(() => {
    // Drawn at its largest size and scaled down, so it is sharp all the way.
    const cx = interpolate(p.value, [0, 1], [r.width - ICON_RIGHT - SMALL_ICON / 2, W / 2]);
    const cy = interpolate(p.value, [0, 1], [r.iconY, fullIconTop + BIG_ICON / 2]);
    // The frame pushes its children in while it is there.
    const frame = interpolate(p.value, [0, 0.5], [FRAME, 0], "clamp");
    return {
      transform: [
        { translateX: cx - BIG_ICON / 2 - frame },
        { translateY: cy - BIG_ICON / 2 - frame },
        { scale: interpolate(p.value, [0, 1], [SMALL_ICON / BIG_ICON, 1]) },
      ],
    };
  });
  const resting = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.15], [1, 0], "clamp") }));
  const words = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.8, 1], [0, 1], "clamp") }));

  return (
    <Animated.View style={[styles.page, { backgroundColor: accent.fill, borderColor: colors.surface.inverse }, page]}>
      {from ? (
        <Animated.View style={[styles.resting, { width: from.width, height: 2 * from.iconY }, resting]}>
          <RestingWords card={card} ink={accent.ink} />
        </Animated.View>
      ) : null}
      {icon ? (
        <Animated.View style={[styles.glyph, glyph]}>
          <Icon name={icon} size={BIG_ICON} color={accent.ink} />
        </Animated.View>
      ) : null}
      <Animated.View style={[styles.words, { width: W, top: fullIconTop + BIG_ICON + WORDS_GAP }, words]}>
        <Words card={card} ink={accent.ink} />
      </Animated.View>
    </Animated.View>
  );
};

/** Inside the folder's window: the tapped page, growing from where it rests. */
export const GrowingPage: React.FC<{
  card: HomePriorityCard;
  /** Measured in the window, before the tilt's own small growth is taken off. */
  from: PageRect & { tilt: number; iconY: number };
  onFull: () => void;
}> = ({ card, from, onFull }) => {
  const ref = useRef<View>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  return (
    <View
      ref={ref}
      style={StyleSheet.absoluteFill}
      // On Android a Modal's window may not start where the app's does.
      onLayout={() => ref.current?.measureInWindow((x, y) => setOrigin((o) => o ?? { x, y }))}
    >
      {origin ? (
        <PageFace card={card} from={{ ...from, x: from.x - origin.x, y: from.y - origin.y }} onFull={onFull} />
      ) : null}
    </View>
  );
};

type CoverState = { card: HomePriorityCard | null; leaving: boolean };
const useCover = create<CoverState>(() => ({ card: null, leaving: false }));

/** True while the full page hides the app. */
export const usePageCovered = () => useCover((s) => s.card !== null);

/** Puts the full page up in the app itself. Always follow with `leavePageCover`. */
export const showPageCover = (card: HomePriorityCard) => useCover.setState({ card, leaving: false });
/** The new screen has been asked for: give it a moment, then fade. */
export const leavePageCover = () => useCover.setState({ leaving: true });

const Cover: React.FC<{ card: HomePriorityCard; leaving: boolean }> = ({ card, leaving }) => {
  const opacity = useSharedValue(1);
  // Whatever happens to the folder, the cover never outstays this.
  useEffect(() => {
    const t = setTimeout(leavePageCover, LONGEST);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const gone = () => useCover.setState({ card: null, leaving: false });
    opacity.value = withDelay(HOLD, withTiming(0, { duration: duration.reveal, easing: easing.out }));
    // A timer, not the animation's own callback: an interrupted fade must never leave the cover up.
    const t = setTimeout(gone, HOLD + duration.reveal);
    return () => clearTimeout(t);
  }, [leaving, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, fade]}
      pointerEvents={leaving ? "none" : "auto"}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <PageFace card={card} />
    </Animated.View>
  );
};

/** Mounted once, above every screen. */
export const PageCoverHost: React.FC = () => {
  const { card, leaving } = useCover();
  return card ? <Cover key={card.key} card={card} leaving={leaving} /> : null;
};

const styles = StyleSheet.create({
  page: { position: "absolute", overflow: "hidden" },
  glyph: { position: "absolute", left: 0, top: 0, width: BIG_ICON, height: BIG_ICON },
  // Pulled out by the frame: an absolute child starts inside its parent's border.
  resting: { position: "absolute", left: -FRAME, top: -FRAME, justifyContent: "center", paddingLeft: spacing.xl, paddingRight: ICON_RIGHT + SMALL_ICON + spacing.md },
  centred: { textAlign: "center" },
  words: { position: "absolute", left: 0, alignItems: "center", paddingHorizontal: spacing["3xl"], gap: spacing.xs },
});
