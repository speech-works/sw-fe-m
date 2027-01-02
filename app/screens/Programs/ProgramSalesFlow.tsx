import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  cancelAnimation,
  Extrapolation,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cleanTitle } from "./cleanTitle";
import PressableScale from "../../components/PressableScale";

import {
  AnimatedNumber,
  borderWidth,
  castShadow,
  easing,
  Gradient,
  Icon,
  IconButton,
  icons,
  mix,
  radius,
  Sheet,
  size,
  space,
  spacing,
  staggerEntering,
  Text,
  useTheme,
  accentEdge,
  primaryEdge,
  withAlpha,
} from "../../design-system";
import PriceTag from "../../components/PriceTag";
import { storePriceFor, useStorePrices } from "../../hooks/useStorePrices";
import {
  resolvePriceDisplay,
  savingLabelFor,
  type StorePrice,
} from "../../services/priceDisplay";
import { OfferItem } from "../../api";
import { getProgramEvidence } from "../../api/packs";
import {
  PackBrochure,
  type ProgramEvidenceSummary,
} from "../../api/packs/types";
import EvidenceNode from "./EvidenceNode";
import {
  CoverBackdrop,
  StandaloneCover,
} from "../../components/ProgramCoverArt";
import {
  programCoverFor,
  type ProgramCover,
} from "../../util/packs/programCover";
import ProgramEvidence from "./ProgramEvidence";
import { WaitMessage } from "../../components/WaitMessage";
import {
  NOTHING_CHARGED_UNTIL_CONFIRM,
  waitMessageCandidates,
} from "../../services/purchaseSettlement";
import { useOnScreen } from "../../design-system/useOnScreen";
import { useFocusEffect } from "@react-navigation/native";
import type { PreviewStory } from "../../constants/previewStories";
import { nextPreviewStory } from "../../util/packs/previewStory";
import { StoryCard } from "./PreviewStory/StoryCard";

/**
 * The pre-purchase sales experience for one program — an immersive, swipeable
 * multi-page story with a persistent price+Buy bar, so a ready buyer can convert
 * from any page while the undecided one is walked through the value.
 *
 * PRESENTATION ONLY. Every number is server-owned and passed in already resolved:
 * the price/anchor come from the offer, and the "matched to you" hook renders ONLY
 * when the server supplied a reason. Nothing here computes a price or invents a
 * rating/testimonial: the same
 * shown-≠-charged honesty rules the old screen enforced.
 *
 * Motion is gated on reduced motion throughout (the ambient nudge goes quiet; the
 * per-page settle keeps opacity, drops translate). The pager is user-driven —
 * dots and parallax interpolate off the live scroll offset, never a timed loop.
 */

export interface ProgramSalesFlowProps {
  brochure: PackBrochure | null;
  offer: OfferItem;
  /** Founder cohort — flips the discount note to "Founder price". */
  isFounder: boolean;
  purchasing: boolean;
  /**
   * Set while the server has paused selling. Shown in place of the buy
   * button, so the review sheet and the store sheet cannot open.
   */
  pausedLine?: string | null;
  /** The F1 waiting line, shown under Buy, or null. */
  statusLine?: string | null;
  /** Set while Buy must wait: the button is disabled, with a spinner and this label. */
  busyLabel?: string | null;
  /** False: the waiting button shows no spinner (a wait of days). Default true. */
  busySpinner?: boolean;
  /** A one-time note under Buy (no icon), or null. */
  note?: string | null;
  /** The dock's Buy was tapped (before the review sheet opens). */
  onBuyTapped?: () => void;
  onBuy: () => void;
  /** The preview story's buy button was tapped, at this time: open the review sheet once, like the dock's own button. */
  openSheetAt?: number | null;
  /** That tap is used up. The parent forgets it, so a page that mounts again never opens the sheet by itself. */
  onSheetAtUsed?: () => void;
  /** Play this free preview story. Without it, no story is offered. */
  onPlayStory?: (storyId: string, price: string) => void;
  onBack: () => void;
}

/** Ambient drift period (ms) for the hero emblem. Slow — atmosphere, not UI. */
const FLOAT_PERIOD = 3200;

/** The fade back from the story takes about this long. */
const STORY_TO_SHEET_MS = 450;

/** Buy-button light sweep: one glide, then a rest, on repeat. Premium, not a nag. */
const SHIMMER_SWEEP = 1100;
const SHIMMER_GAP = 2400;
const SHEEN_W = 84;

/**
 * Below this height the days/sessions row on the cover slides under the price.
 * The cover line above it already says how many days.
 */
const COVER_STATS_MIN_HEIGHT = 720;

const ProgramSalesFlow: React.FC<ProgramSalesFlowProps> = ({
  brochure,
  offer,
  isFounder,
  purchasing,
  pausedLine = null,
  statusLine = null,
  busyLabel = null,
  busySpinner = true,
  note = null,
  onBuyTapped,
  onBuy,
  openSheetAt = null,
  onSheetAtUsed,
  onPlayStory,
  onBack,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

  const scrollX = useSharedValue(0);
  const [activeIndex, setActiveIndex] = useState(0);
  // Measured pager area — pages must be given an explicit width/height inside a
  // horizontal ScrollView, so we render them only once we know the box.
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [barH, setBarH] = useState(0);
  // The "Get" button opens a review sheet; the real purchase fires only once
  // that sheet has fully closed (confirmRef gate + Sheet.onDismissed), so its
  // success/error sheet never stacks over ours — the iOS two-modal freeze.
  const [sheetOpen, setSheetOpen] = useState(false);
  const confirmRef = useRef(false);

  // Back from the story with "buy": the same step as the dock's button. Once per tap, and never while selling is paused or a
  // payment is being checked. It waits until this page stands still, so the sheet does not open over a page that is still moving.
  const buyable = !pausedLine && busyLabel === null && !purchasing;
  useEffect(() => {
    if (openSheetAt === null) return;
    const t = setTimeout(() => {
      onSheetAtUsed?.();
      if (!buyable) return;
      onBuyTapped?.();
      setSheetOpen(true);
    }, STORY_TO_SHEET_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the tap decides, not a new callback
  }, [openSheetAt, buyable]);

  // ── The research behind this program, for the buyer who wants to check ──
  //
  // Summary only, and only to decide whether the card may appear at all: the
  // count and the "we show you the shaky one too" promise both come off this
  // payload and neither may be hardcoded. The full list loads inside the sheet
  // when it opens, so an undecided buyer never pays for a request they did not
  // ask for. A failure is silent: no card, and the sale is unaffected.
  const catalogKey = brochure?.catalogKey ?? offer.key;
  const [evidence, setEvidence] = useState<ProgramEvidenceSummary | null>(null);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  // Which source page the research sheet is on. Held here because the way
  // back to the list is the sheet's own header button, and the header is ours.
  const [evidenceSelected, setEvidenceSelected] = useState<number | null>(null);
  const closeEvidence = () => {
    setEvidenceOpen(false);
    setEvidenceSelected(null);
  };
  useEffect(() => {
    let live = true;
    void getProgramEvidence(catalogKey)
      .then((s) => {
        if (live) setEvidence(s);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [catalogKey]);

  // The free preview story. Asked again on every visit, because a program with several stories shows the next one each time.
  const [story, setStory] = useState<PreviewStory | null>(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      void nextPreviewStory(catalogKey).then((s) => live && setStory(s));
      return () => {
        live = false;
      };
    }, [catalogKey]),
  );

  const scrollHandler = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  // Settled page index → JS, without a per-frame hop (drives the swipe hint).
  useDerivedValue(() => {
    if (area.w <= 0) return;
    const idx = Math.round(scrollX.value / area.w);
    runOnJS(setActiveIndex)(idx);
  }, [area.w]);

  const dayCount = brochure?.arcDays ?? offer.arcDays ?? null;
  const sessionCount = brochure?.moduleCount ?? 0;
  const modules = brochure?.modules ?? [];
  const title = brochure?.title ?? offer.title;
  const pitch = brochure?.description ?? offer.blurb ?? null;
  const cover = programCoverFor(
    catalogKey,
    brochure?.coverImage ?? offer.coverImage,
  );

  // TWO ids: what this pack charges, and the tier its struck "was" quotes. The
  // hook dedupes, so an offer that anchors against itself costs one lookup.
  const { prices: storePrices } = useStorePrices([
    offer.tierProductId,
    offer.anchorTierProductId,
  ]);
  const storePrice = storePrices[offer.tierProductId];
  const storeAnchor = storePriceFor(storePrices, offer.anchorTierProductId);
  // ONE resolution drives the strike, the badge and the saving line, so they can
  // never disagree. Resolved rather than read off `anchorPriceInr > priceInr`:
  // that constant can claim a discount the store does not actually give this
  // buyer, and a "Launch offer" badge with no struck price under it is the same
  // unbacked claim as a fabricated "was".
  const priceDisplay = resolvePriceDisplay({
    store: storePrice,
    anchorStore: storeAnchor,
    inr: offer.priceInr,
    usd: offer.priceUsd,
    anchorInr: offer.anchorPriceInr,
    anchorUsd: offer.anchorPriceUsd,
  });
  const discounted = priceDisplay.anchorAmount != null;
  // The saving must be quoted in the SAME currency as the price above it.
  // savingLabelFor returns null when there is no honest saving to state, and the
  // whole line is then withheld rather than shown in the wrong money.
  const savingLabel = savingLabelFor(priceDisplay);
  const priceNote = discounted
    ? isFounder
      ? "Founder price"
      : "Launch offer"
    : undefined;

  // Content must clear the floating control row (back + dots, which sit at
  // insets.top + spacing.sm and are size.backBtn tall) by the app's standard
  // back-bar→title gap — otherwise the header crams right up against them.
  const topPad = insets.top + spacing.sm + size.backBtn + space.titleGap;
  // Content must clear the full-height buy dock (its measured height already
  // includes the fade headroom and the safe-area padding).
  const bottomPad = (barH || 176) + spacing.md;

  // ── Build the page list (some pages depend on the data we actually have) ──
  const pages = useMemo(() => {
    const list: React.ReactNode[] = [];

    // 1. HOOK — the cinematic open.
    list.push(
      <HookPage
        key="hook"
        topPad={topPad}
        bottomPad={bottomPad}
        eyebrow={dayCount ? `${dayCount}-day program` : "Guided program"}
        title={title}
        pitch={pitch}
        matchReason={offer.match?.reason ?? null}
        dayCount={dayCount}
        sessionCount={sessionCount}
        reduceMotion={reduceMotion}
        hintVisible={activeIndex === 0 && modules.length > 0}
        cover={cover}
        coverTitle={offer.title}
        story={story}
        onPlayStory={onPlayStory && story ? () => onPlayStory(story.id, priceDisplay.price) : undefined}
      />,
    );

    // 2. THE ARC — the day-by-day timeline (only when we have a curriculum).
    // The offer + value + confirm now live in the review sheet the "Get" button
    // opens, so there is no separate paywall page to duplicate them.
    if (modules.length > 0) {
      list.push(
        <PlanPage
          key="plan"
          topPad={topPad}
          title={dayCount ? `Your ${dayCount} days` : "Your plan"}
          modules={modules}
          bottomPad={bottomPad}
          // The last stop on the rail, after the last day, which is where a
          // reader who has just read the whole arc is asking whether any of
          // it is real. Never on the hook: that page is the promise, and a
          // source list argues with it.
          footer={
            evidence && evidence.claimCount > 0 ? (
              <EvidenceNode
                claimCount={evidence.claimCount}
                onPress={() => setEvidenceOpen(true)}
              />
            ) : null
          }
        />,
      );
    }

    return list;
  }, [
    topPad,
    dayCount,
    title,
    pitch,
    offer,
    sessionCount,
    reduceMotion,
    activeIndex,
    modules,
      bottomPad,
    priceNote,
    evidence,
    cover,
    story,
    onPlayStory,
    priceDisplay.price,
  ]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background.canvas }]}>
      <View
        style={styles.pagerArea}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width !== area.w || height !== area.h) setArea({ w: width, h: height });
        }}
      >
        {area.w > 0 ? (
          <Animated.ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={scrollHandler}
            scrollEventThrottle={16}
          >
            {pages.map((page, i) => (
              <PagerPage
                key={i}
                index={i}
                width={area.w}
                height={area.h}
                scrollX={scrollX}
                reduceMotion={reduceMotion}
              >
                {page}
              </PagerPage>
            ))}
          </Animated.ScrollView>
        ) : null}
      </View>

      {/* Top scrim — keeps the back button + dots legible over the bright hero. */}
      <Gradient
        token="scrimUp"
        style={[styles.topScrim, { height: topPad + spacing.md }]}
        pointerEvents="none"
      />

      {/* Fixed top controls — back + paging dots, above the pager. */}
      <View style={[styles.topBar, { top: insets.top + spacing.sm }]}>
        <IconButton name={icons.back} onPress={onBack} accessibilityLabel="Go back" />
        <View style={styles.dots}>
          {pages.map((_, i) => (
            <Dot key={i} index={i} scrollX={scrollX} width={area.w} colors={colors} />
          ))}
        </View>
        {/* Spacer to keep the dots centred against the back button. */}
        <View style={{ width: size.backBtn }} />
      </View>

      {/* Persistent buy dock — the premium paywall pattern: content fades out
          beneath a centered price and ONE full-width glowing CTA. No container
          chrome, so the button is the only bright object at the bottom. */}
      <View
        onLayout={(e) => setBarH(e.nativeEvent.layout.height)}
        style={styles.buyBar}
        pointerEvents="box-none"
      >
        {/* The fade ends where the price starts; from there down the dock is solid,
            so no day text shows behind the price (founder 24 Dec 2026). */}
        <Gradient
          colors={[
            withAlpha(colors.background.canvas, 0),
            colors.background.canvas,
          ]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.buyFade}
          pointerEvents="none"
        />
        <View style={[styles.buyBarInner, { backgroundColor: colors.background.canvas, paddingBottom: insets.bottom + spacing.md }]}>
          <PriceTag
            priceInr={offer.priceInr}
            anchorInr={offer.anchorPriceInr}
            priceUsd={offer.priceUsd}
            anchorUsd={offer.anchorPriceUsd}
            store={storePrice}
            storeAnchor={storeAnchor}
            center
          />
          {discounted && priceNote && savingLabel ? (
            // The REAL saving, derived from the two server prices — the honest
            // loss-aversion line, in the success green that pairs with brand orange.
            <Text variant="caption" color={colors.feedback.successText} center>
              {priceNote} · Save {savingLabel}
            </Text>
          ) : null}
          {pausedLine ? (
            <Text variant="body" color="primary" center>
              {pausedLine}
            </Text>
          ) : (
            <>
              <BuyButton
                label={`Get ${offer.title}`}
                loading={purchasing || busyLabel !== null}
                busyLabel={busyLabel}
                spinner={busySpinner}
                onPress={() => {
                  onBuyTapped?.();
                  setSheetOpen(true);
                }}
                reduceMotion={reduceMotion}
              />
              {/* UNDER the button, centred, caption style (founder, 9 Nov
                  2026). L3: the fixed-height slot is ALWAYS reserved, from
                  the first paint, so the button never moves between a fresh
                  visit, waiting, checking and a note. Normal state: the
                  checkout sheet's own "Nothing is charged until you
                  confirm."; F1 wait or a note: that message; F3 checking:
                  the message slot stays empty (WaitMessage shows the idle
                  line only when no wait is on, see `idleText`). The dock is
                  measured (barH), so the slot never covers the page above. */}
              <WaitMessage
                text={statusLine ?? note}
                candidates={waitMessageCandidates("program")}
                reserve
                idleText={busyLabel === null ? NOTHING_CHARGED_UNTIL_CONFIRM : null}
              />
            </>
          )}
        </View>
      </View>

      <PurchaseSheet
        visible={sheetOpen && !pausedLine && busyLabel === null}
        onClose={() => setSheetOpen(false)}
        onDismissed={() => {
          if (confirmRef.current) {
            confirmRef.current = false;
            onBuy();
          }
        }}
        onConfirm={() => {
          confirmRef.current = true;
          setSheetOpen(false);
        }}
        reduceMotion={reduceMotion}
        eyebrow={dayCount ? `${dayCount}-day program` : "Guided program"}
        title={title}
        matchReason={offer.match?.reason ?? null}
        dayCount={dayCount}
        credits={offer.creditGrantAmount}
        priceInr={offer.priceInr}
        anchorInr={offer.anchorPriceInr}
        priceUsd={offer.priceUsd}
        anchorUsd={offer.anchorPriceUsd}
        store={storePrice}
        storeAnchor={storeAnchor}
        savingLabel={savingLabel}
        note={priceNote}
      />

      {/* The research, on demand. A separate native modal from the purchase
          sheet and never open at the same time: the card that opens this one
          lives on a pager page, which is behind that sheet whenever it shows. */}
      <Sheet
        visible={evidenceOpen && !sheetOpen}
        onClose={closeEvidence}
        // The short form of the title ProgramEvidence gives its own Page.
        // This header shares its row with a back and a close button, and the
        // full line wrapped under them.
        title="The research"
        // Back sits beside close while a source page is open, the same pair
        // the reminder sheet shows on its second step. The page itself draws
        // no back control: the sheet header is where the app keeps them.
        right={
          evidenceSelected !== null ? (
            <>
              <IconButton
                name={icons.back}
                onPress={() => setEvidenceSelected(null)}
                accessibilityLabel="Back to all sources"
              />
              <IconButton name={icons.close} onPress={closeEvidence} accessibilityLabel="Close" />
            </>
          ) : (
            <IconButton name={icons.close} onPress={closeEvidence} accessibilityLabel="Close" />
          )
        }
      >
        <ProgramEvidence
          embedded
          catalogKey={catalogKey}
          programTitle={title}
          onBack={closeEvidence}
          selected={evidenceSelected}
          onSelectedChange={setEvidenceSelected}
        />
      </Sheet>
    </View>
  );
};

export default ProgramSalesFlow;

/* ─────────────────────────────── The buy button ───────────────────────── */

interface BuyButtonProps {
  label: string;
  loading: boolean;
  /** Shown beside the spinner while loading. Without it the spinner stands alone. */
  busyLabel?: string | null;
  /** False: the busy label stands alone, with no spinner. */
  spinner?: boolean;
  onPress: () => void;
  reduceMotion: boolean;
}

/**
 * The one CTA worth making feel alive, on the dark scheme: a brand-gradient fill,
 * a warm orange glow that lifts it off the dock, and a slow light sweep that
 * says "tap me" without nagging (it glides once, then rests). A purchase CTA is
 * a rare, high-stakes surface — the one place this much motion earns its keep.
 * Press-scale + loading are preserved; the sweep is fully reduced-motion gated.
 */
const BuyButton: React.FC<BuyButtonProps> = ({
  label,
  loading,
  busyLabel = null,
  spinner = true,
  onPress,
  reduceMotion,
}) => {
  const { colors, scheme } = useTheme();
  // A WAIT LOOKS DISABLED. With a busy label (F1 "Please wait…", F3 "Checking
  // your payment…") the button takes the design system's disabled fill, with
  // no brand gradient, no sweep and no glow. The spinner and label use the
  // secondary text ink rather than the faint disabled ink, so the words that
  // say why it is waiting stay readable.
  const busy = loading && !!busyLabel;
  const ink = busy ? colors.text.secondary : colors.action.onPrimary;
  // The light scheme is flat: one solid orange, with no glow and no light sweep.
  const flat = scheme !== "dark";
  const shine = colors.surface.inverse;
  const [w, setW] = useState(0);
  const shimmer = useSharedValue(0);
  const onScreen = useOnScreen();   // endless loops only while this can be seen

  useEffect(() => {
    if (reduceMotion || flat || w === 0 || busy || !onScreen) { cancelAnimation(shimmer); return; }
    shimmer.value = withRepeat(
      withDelay(
        SHIMMER_GAP,
        withTiming(1, { duration: SHIMMER_SWEEP, easing: easing.inOut }),
      ),
      -1,
      false,
    );
    return () => cancelAnimation(shimmer);
  }, [reduceMotion, flat, w, shimmer, busy, onScreen]);

  const sweepStyle = useAnimatedStyle(() => ({
    opacity: interpolate(shimmer.value, [0, 0.15, 0.85, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: interpolate(shimmer.value, [0, 1], [-SHEEN_W, w + SHEEN_W]) },
      { rotate: "18deg" },
    ],
  }));

  return (
    <PressableScale
      scaleTo={0.97}
      onPress={loading ? undefined : onPress}
      disabled={loading}
      accessibilityState={{ disabled: loading, busy: loading }}
      style={[
        styles.buyCta,
        busy
          ? { backgroundColor: colors.action.disabledBg }
          : [
              { backgroundColor: colors.action.primary },
              // Brand-coloured lift under the buy CTA. `blur: 24` is the CSS
              // form of the `shadowRadius: 12` this used to carry.
              flat ? null : castShadow(colors.action.primary, { y: 4, blur: 24, alpha: 0.5, elevation: 8 }),
              primaryEdge(colors),
            ],
      ]}
    >
      <View
        style={styles.buyClip}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
      >
        {busy ? null : (
          <Gradient token="brand" style={StyleSheet.absoluteFill} pointerEvents="none" />
        )}
        {!reduceMotion && !flat && w > 0 && !busy ? (
          <Animated.View style={[styles.buySweep, sweepStyle]} pointerEvents="none">
            <Gradient
              colors={[withAlpha(shine, 0), withAlpha(shine, 0.5), withAlpha(shine, 0)]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        ) : null}

        {loading && busyLabel ? (
          // buyClip is already a centred row with a gap.
          <>
            {spinner ? <ActivityIndicator color={ink} /> : null}
            <Text variant="title" color={ink} numberOfLines={1}>
              {busyLabel}
            </Text>
          </>
        ) : loading ? (
          <ActivityIndicator color={ink} />
        ) : (
          <Text variant="title" color={ink} numberOfLines={1}>
            {label}
          </Text>
        )}
      </View>
    </PressableScale>
  );
};

/* ────────────────────────────── Pager plumbing ────────────────────────── */

interface PagerPageProps {
  index: number;
  width: number;
  height: number;
  scrollX: Animated.SharedValue<number>;
  reduceMotion: boolean;
  children: React.ReactNode;
}

/** One full-bleed page — content settles (fade + slight rise) as it centres. */
const PagerPage: React.FC<PagerPageProps> = ({
  index,
  width,
  height,
  scrollX,
  reduceMotion,
  children,
}) => {
  const style = useAnimatedStyle(() => {
    const input = [(index - 1) * width, index * width, (index + 1) * width];
    const opacity = interpolate(scrollX.value, input, [0.3, 1, 0.3], Extrapolation.CLAMP);
    const translateY = reduceMotion
      ? 0
      : interpolate(scrollX.value, input, [20, 0, 20], Extrapolation.CLAMP);
    return { opacity, transform: [{ translateY }] };
  });

  return (
    <View style={{ width, height }}>
      <Animated.View style={[styles.pageInner, style]}>{children}</Animated.View>
    </View>
  );
};

interface DotProps {
  index: number;
  scrollX: Animated.SharedValue<number>;
  width: number;
  colors: ReturnType<typeof useTheme>["colors"];
}

/** Paging dot — width + colour interpolate off the live offset (active = pill). */
const Dot: React.FC<DotProps> = ({ index, scrollX, width, colors }) => {
  const active = colors.action.primary;
  const inactive = colors.text.disabled;
  const style = useAnimatedStyle(() => {
    const pos = width > 0 ? scrollX.value / width : 0;
    const dist = Math.abs(pos - index);
    return {
      width: interpolate(dist, [0, 1], [20, 8], Extrapolation.CLAMP),
      backgroundColor: interpolateColor(dist, [0, 1], [active, inactive]),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
};

/* ─────────────────────────────── Page 1: Hook ─────────────────────────── */

/**
 * The cover on the sales page: smaller than the owned page's, because this
 * page does not scroll and the price bar sits under it.
 */
const SALES_COVER_W = 184;
/** With a story card the cover gives some of its room away, and more on a short phone: the card must show without a scroll. */
const SALES_COVER_W_STORY = 148;
const SALES_COVER_W_SHORT = 100;

interface HookPageProps {
  topPad: number;
  bottomPad: number;
  eyebrow: string;
  title: string;
  pitch: string | null;
  matchReason: string | null;
  dayCount: number | null;
  sessionCount: number;
  reduceMotion: boolean;
  hintVisible: boolean;
  /**
   * The program's cover. With one, the page opens on the whole cover, standing
   * on a blurred copy of the same picture; the length, the title, the pitch
   * and the numbers follow, centred under it. Without one, the page is the
   * warm glow and drifting emblem it always was.
   */
  cover: ProgramCover | null;
  /**
   * The catalogue name Home and the shop print beside the same cover. Some
   * pack titles carry a subtitle in brackets ("Bouncing Back (The Post-Block
   * Reset)"), and the extra line pushed the numbers into the price bar.
   */
  coverTitle: string;
  story: PreviewStory | null;
  onPlayStory?: () => void;
}

const HookPage: React.FC<HookPageProps> = ({
  topPad,
  bottomPad,
  eyebrow,
  title,
  pitch,
  matchReason,
  dayCount,
  sessionCount,
  reduceMotion,
  hintVisible,
  cover,
  coverTitle,
  story,
  onPlayStory,
}) => {
  const { height: windowHeight } = useWindowDimensions();
  const { colors, scheme } = useTheme();
  const glow = colors.action.primary;
  /**
   * ── NOTHING ON THIS PAGE MAY SIT UNDER THE BUY DOCK ──────────────────────
   * The dock floats over the pager and grows: a waiting line, a one-time note
   * or a two-line price push it up. `bottomPad` is its MEASURED height, but
   * this page used to be a fixed column, so content taller than what was left
   * overflowed downward under the dock ("Swipe to see your plan" under the
   * price, iPhone 16 Pro, 9 Nov 2026).
   *
   * Now: when the content does not fit above the dock, the days/sessions row
   * goes first (the cover line already says how many days; short phones never
   * had it). If it still does not fit, the page scrolls, and its bottom
   * padding (the dock height) keeps the last line clear of the dock. Reset
   * whenever the dock height changes, so a shrinking dock brings the row back.
   */
  const [viewportH, setViewportH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const [statsDropped, setStatsDropped] = useState(false);
  useEffect(() => {
    setStatsDropped(false);
  }, [bottomPad]);
  // Both sizes arrive in either order (content size often first), so the
  // comparison runs whenever either one changes.
  useEffect(() => {
    if (!statsDropped && viewportH > 0 && contentH > viewportH + 0.5) {
      setStatsDropped(true);
    }
  }, [statsDropped, viewportH, contentH]);
  const onContentSize = (_w: number, h: number) => setContentH(h);
  const showStats = (dayCount || sessionCount > 0) && !statsDropped;
  const fillProps = {
    style: styles.hookScroll,
    contentContainerStyle: [
      styles.hookFillScroll,
      { paddingTop: topPad, paddingBottom: bottomPad },
    ],
    showsVerticalScrollIndicator: false,
    bounces: false,
    onLayout: (e: { nativeEvent: { layout: { height: number } } }) =>
      setViewportH(e.nativeEvent.layout.height),
    onContentSizeChange: onContentSize,
  };
  const nudge = useSharedValue(0);
  const drift = useSharedValue(0);
  const onScreen = useOnScreen();   // endless loops only while this can be seen
  useEffect(() => {
    if (reduceMotion || !onScreen) { cancelAnimation(nudge); cancelAnimation(drift); return; }
    nudge.value = withRepeat(
      withTiming(1, { duration: 900, easing: easing.loop }),
      -1,
      true,
    );
    // Slow ambient drift for the hero emblem — atmosphere, not UI.
    drift.value = withRepeat(
      withTiming(1, { duration: FLOAT_PERIOD, easing: easing.loop }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(nudge);
      cancelAnimation(drift);
    };
  }, [reduceMotion, onScreen, nudge, drift]);
  const nudgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: nudge.value * 6 }],
  }));
  const glyphStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -6 + drift.value * 12 },
      { rotate: `${-12 + drift.value * 5}deg` },
    ],
  }));

  const hint = hintVisible ? (
    <View style={styles.hint}>
      <Text variant="label" color="tertiary">
        Swipe to see your plan
      </Text>
      <Animated.View style={nudgeStyle}>
        <Icon name={icons.chevronRight} size={size.iconSm} color={colors.text.tertiary} />
      </Animated.View>
    </View>
  ) : null;

  const matchPill = matchReason ? (
    <Animated.View
      entering={staggerEntering(3, reduceMotion)}
      style={[
        styles.matchPill,
        {
          backgroundColor: colors.surface.default,
          borderColor: colors.border.default,
        },
      ]}
    >
      <Icon name={icons.roadmap} size={size.iconSm} color={colors.text.accent} />
      <Text variant="bodySm" color="secondary" style={styles.flex1}>
        {matchReason}
      </Text>
    </Animated.View>
  ) : null;

  const storyCard = story && onPlayStory ? (
    <Animated.View entering={staggerEntering(2, reduceMotion)} style={styles.storyCard}>
      <StoryCard story={story} onPress={onPlayStory} />
    </Animated.View>
  ) : null;

  if (cover) {
    return (
      <View style={styles.hookRoot}>
        {/* The cover's own colours, blurred. Only on ink: the light page is plain white. */}
        {scheme === "dark" ? <CoverBackdrop cover={cover} height="76%" /> : null}
        <ScrollView {...fillProps}>
          <Animated.View entering={staggerEntering(0, reduceMotion)}>
            <StandaloneCover
              cover={cover}
              eyebrow={eyebrow}
              title={coverTitle}
              width={storyCard && windowHeight < COVER_STATS_MIN_HEIGHT ? SALES_COVER_W_SHORT : storyCard ? SALES_COVER_W_STORY : SALES_COVER_W}
            />
          </Animated.View>
          {storyCard}
          {pitch ? (
            <Animated.View entering={staggerEntering(1, reduceMotion)}>
              <Text
                variant="body"
                color="secondary"
                center
                style={styles.coverPitch}
              >
                {pitch}
              </Text>
            </Animated.View>
          ) : null}

          {matchPill}

          {showStats && !storyCard && windowHeight >= COVER_STATS_MIN_HEIGHT && (
            <Animated.View
              entering={staggerEntering(2, reduceMotion)}
              style={[styles.statsRow, styles.coverStats]}
            >
              {dayCount ? <Stat value={dayCount} label="days" centered /> : null}
              {dayCount && sessionCount > 0 ? (
                <View style={[styles.statRule, { backgroundColor: colors.border.strong }]} />
              ) : null}
              {sessionCount > 0 ? (
                <Stat value={sessionCount} label="sessions" centered />
              ) : null}
            </Animated.View>
          )}

          <View style={styles.hookGap} />
          {hint}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.hookRoot}>
      {/* Premium dark hero — the constitution's "dark + orange accents, never an
          orange flood": warm light falls from the top, an orange orb glow and the
          drifting brand emblem give atmosphere, and the content speaks in accents. */}
      {scheme === "dark" ? (
        <Gradient
          colors={[withAlpha(glow, 0.16), withAlpha(glow, 0)]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.hookWarmth}
          pointerEvents="none"
        />
      ) : null}
      <View
        style={[styles.hookBlob, { backgroundColor: withAlpha(glow, 0.08) }]}
        pointerEvents="none"
      />
      <Animated.View style={[styles.hookGlyph, glyphStyle]} pointerEvents="none">
        <Icon name={icons.roadmap} size={216} color={withAlpha(glow, 0.14)} />
      </Animated.View>

      <ScrollView {...fillProps}>
        <View style={styles.hookGap} />

        <Animated.View entering={staggerEntering(0, reduceMotion)}>
          <Text variant="eyebrow" color="accent">
            {eyebrow}
          </Text>
        </Animated.View>
        <Animated.View entering={staggerEntering(1, reduceMotion)}>
          <Text variant="display" color="primary" style={styles.hookTitle}>
            {title}
          </Text>
        </Animated.View>
        {pitch ? (
          <Animated.View entering={staggerEntering(2, reduceMotion)}>
            <Text variant="body" color="secondary">
              {pitch}
            </Text>
          </Animated.View>
        ) : null}

        {storyCard}
        {matchPill}

        {showStats && (
          <Animated.View
            entering={staggerEntering(4, reduceMotion)}
            style={styles.statsRow}
          >
            {dayCount ? <Stat value={dayCount} label="days" /> : null}
            {dayCount && sessionCount > 0 ? (
              <View style={[styles.statRule, { backgroundColor: colors.border.strong }]} />
            ) : null}
            {sessionCount > 0 ? (
              <Stat value={sessionCount} label="sessions" />
            ) : null}
          </Animated.View>
        )}

        <View style={styles.hookGap} />

        {hint}
      </ScrollView>
    </View>
  );
};

interface StatProps {
  value: number;
  label: string;
  /** Under a centred cover the pair centres too. */
  centered?: boolean;
}

const Stat: React.FC<StatProps> = ({ value, label, centered }) => (
  <View style={[styles.stat, centered && styles.statCentered]}>
    <AnimatedNumber value={value} variant="display" color="primary" />
    <Text variant="label" color="tertiary">
      {label}
    </Text>
  </View>
);

/* ───────────────────────────── Page 2: The arc ────────────────────────── */

interface PlanPageProps {
  topPad: number;
  title: string;
  modules: PackBrochure["modules"];
  bottomPad: number;
  /**
   * One more stop on the rail after the last day, marked with a dashed "?"
   * in place of a number. The rail is drawn here so it lines up with the days
   * by construction; the footer supplies only the row's text. Optional.
   */
  footer?: React.ReactNode;
}

const PlanPage: React.FC<PlanPageProps> = ({
  topPad,
  title,
  modules,
  bottomPad,
  footer,
}) => {
  const { colors } = useTheme();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  // The top dissolve reveals only as the list moves — day 1 stays crisp at rest,
  // then content melts into the canvas under the header as you scroll up.
  const topFadeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 40], [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <View style={[styles.pagePadded, { paddingTop: topPad }]}>
      <Text variant="eyebrow" color="tertiary">
        THE ARC
      </Text>
      <Text variant="h1" color="primary" style={styles.pageTitle}>
        {title}
      </Text>

      <View style={styles.planScrollWrap}>
      <Animated.ScrollView
        style={styles.planScroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: bottomPad, paddingTop: spacing.lg }}
      >
        {modules.map((m, i) => {
          const n = m.dayIndex ?? m.orderIndex ?? i + 1;
          const first = i === 0;
          const last = i === modules.length - 1;
          return (
            <View key={m.id} style={styles.dayRow}>
              <View style={styles.rail}>
                <View
                  style={[
                    styles.node,
                    first
                      ? { backgroundColor: colors.action.primary, ...primaryEdge(colors) }
                      : {
                          backgroundColor: colors.surface.controlOnPage,
                          borderWidth: 1,
                          borderColor: colors.border.strong,
                        },
                  ]}
                >
                  <Text
                    variant="caption"
                    color={first ? colors.action.onPrimary : "secondary"}
                  >
                    {n}
                  </Text>
                </View>
                {!last || footer ? (
                  <View style={[styles.line, { backgroundColor: colors.border.default }]} />
                ) : null}
              </View>
              <View style={styles.dayBody}>
                <Text variant="title" color="primary">
                  {cleanTitle(m.title)}
                </Text>
                {m.description ? (
                  <Text variant="bodySm" color="secondary" style={styles.dayDesc}>
                    {m.description}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
        {footer ? (
          <View style={styles.dayRow}>
            <View style={styles.rail}>
              <View style={[styles.node, styles.askNode, { borderColor: colors.border.strong }]}>
                <Text variant="caption" color="tertiary">
                  ?
                </Text>
              </View>
            </View>
            <View style={styles.dayBody}>{footer}</View>
          </View>
        ) : null}
      </Animated.ScrollView>
        {/* Top dissolve — the mirror of the buy-dock fade. A tall canvas gradient
            whose opacity ramps in with scroll, so the list melts into the canvas
            under the header exactly as it melts into the dock at the bottom. */}
        <Animated.View
          style={[styles.planTopFade, topFadeStyle]}
          pointerEvents="none"
        >
          <Gradient
            colors={[colors.background.canvas, withAlpha(colors.background.canvas, 0)]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </View>
  );
};

/* ─────────────────────────── The purchase sheet ───────────────────────── */

interface PurchaseSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Fires after the sheet has FULLY closed — where the real purchase runs, so
   *  its success/error sheet never stacks over this one (iOS two-modal freeze). */
  onDismissed: () => void;
  /** Confirm tapped — flag the deferred buy and start closing. */
  onConfirm: () => void;
  reduceMotion: boolean;
  eyebrow: string;
  title: string;
  matchReason: string | null;
  dayCount: number | null;
  credits: number;
  priceInr: number;
  anchorInr: number;
  priceUsd: number;
  anchorUsd: number;
  store?: StorePrice | null;
  /** Store price of the anchor tier — a real "was", in the buyer's currency. */
  storeAnchor?: StorePrice | null;
  /** Pre-formatted saving in the displayed currency; null ⇒ withhold the line. */
  savingLabel: string | null;
  note?: string;
}

/**
 * The commit surface — a focused review sheet that earns the tap. Persuasion is
 * white-hat only (Octalysis, done honestly): OWNERSHIP ("yours forever, not a
 * subscription"), the REAL saving vs the standing price (loss-aversion with a
 * true anchor), real
 * "matched to you" personalisation, and risk-reversal. No fabricated countdowns,
 * scarcity, or social proof — every line is server-owned truth.
 */
const PurchaseSheet: React.FC<PurchaseSheetProps> = ({
  visible,
  onClose,
  onDismissed,
  onConfirm,
  reduceMotion,
  eyebrow,
  title,
  matchReason,
  dayCount,
  credits,
  priceInr,
  anchorInr,
  priceUsd,
  anchorUsd,
  store,
  storeAnchor,
  savingLabel,
  note,
}) => {
  const { colors } = useTheme();
  // Same rule as the dock: the deal badge appears only when a real strike does.
  // `anchorInr > priceInr` would badge "Launch offer" over a single unstruck
  // price whenever the backend constant and the store disagree.
  const discounted =
    resolvePriceDisplay({
      store,
      anchorStore: storeAnchor,
      inr: priceInr,
      usd: priceUsd,
      anchorInr,
      anchorUsd,
    }).anchorAmount != null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onDismissed={onDismissed}
      // The program page stays visible behind this sheet, dimmed, the way the
      // store's own payment sheet leaves it. The opaque default turned the
      // page into a black void (F2, Android, 8 Nov 2026).
      backdrop="dim"
      // The gutter moves off the card and onto the body below, so the sheet's
      // scroller runs edge-to-edge. Otherwise its bounds sit exactly on the
      // CTA's edges and clip the button's glow into a flat-sided slab.
      contentStyle={styles.sheetSurface}
    >
      <View style={styles.sheetBody}>
        {/* Identity — compact on purpose, so the offer and CTA stay above the
            fold (the single biggest conversion lever on a small screen). */}
        <View>
          <Text variant="eyebrow" color="tertiary">
            {eyebrow}
          </Text>
          <Text variant="h1" color="primary" style={styles.pageTitle}>
            {title}
          </Text>
          {/* Matched to you — real personalisation, as a slim line, not a box. */}
          {matchReason ? (
            <View style={styles.sheetMatched}>
              <Icon name={icons.roadmap} size={size.iconSm} color={colors.text.accent} />
              <Text variant="bodySm" color="secondary" style={styles.flex1}>
                {matchReason}
              </Text>
            </View>
          ) : null}
        </View>

        {/* The offer — one real one-time price, the saving carried by the badge
            + the struck original. Ownership framing, honest anchor. */}
        <View
          style={[
            styles.offerCard,
            {
              // A warm brand-tinted surface (flattened with mix, per the tint
              // rule) + the orange border = a clearly "selected plan" card.
              backgroundColor: mix(colors.surface.default, colors.action.primary, 0.1),
              borderColor: colors.action.primary,
            },
          ]}
        >
          <View style={styles.offerTop}>
            <Text variant="eyebrow" color="tertiary">
              LIFETIME ACCESS
            </Text>
            {discounted && note ? (
              <View style={[styles.dealBadge, { backgroundColor: colors.accent.success }, accentEdge(colors, "success")]}>
                <Text variant="caption" color={colors.accentOn.success}>
                  {note}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.offerPrice}>
            <PriceTag
              priceInr={priceInr}
              anchorInr={anchorInr}
              priceUsd={priceUsd}
              anchorUsd={anchorUsd}
              store={store}
              storeAnchor={storeAnchor}
            />
          </View>
          {discounted && savingLabel ? (
            <Text
              variant="bodySm"
              color={colors.feedback.successText}
              style={styles.saveLine}
            >
              You save {savingLabel}
            </Text>
          ) : null}
          <Text variant="bodySm" color="secondary">
            One payment. Yours to keep. No subscription.
          </Text>
          {/* The free-updates promise, at the only moment it changes a
              decision, and the same one Udemy makes: buy the course once, get
              every later version of it.

              It reads as a fact about the price rather than a promise about
              us, because the proof is one tap away in the evidence sheet,
              where every claim carries the date somebody last read its study.

              Do not remove this line. It is the app-side half of
              THIS_PROGRAM_WILL_CHANGE in the backend seed, which makes the
              same promise to people who have already bought. */}
          <Text variant="bodySm" color="secondary">
            Every future update included, at no extra cost.
          </Text>
        </View>

        {/* What you get — the value checklist. Ownership already lives in the
            offer card, so it is not repeated here. */}
        <View style={styles.checkList}>
          {dayCount ? (
            <CheckRow label={`${dayCount}-day guided arc, one session a day`} />
          ) : null}
          {credits > 0 ? (
            <CheckRow label={`${credits} AI practice calls, built in`} />
          ) : null}
        </View>

        {/* Commit — the premium button, then the risk-reverser, then an easy out. */}
        <View style={styles.sheetActions}>
          <BuyButton
            label="Unlock now"
            loading={false}
            onPress={onConfirm}
            reduceMotion={reduceMotion}
          />
          <Text variant="caption" color="tertiary" center>
            {NOTHING_CHARGED_UNTIL_CONFIRM}
          </Text>
          <PressableScale onPress={onClose} style={styles.maybeLater}>
            <Text variant="bodySm" color="tertiary">
              Maybe later
            </Text>
          </PressableScale>
        </View>
      </View>
    </Sheet>
  );
};

interface CheckRowProps {
  label: string;
}

const CheckRow: React.FC<CheckRowProps> = ({ label }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.checkRow}>
      <Icon
        name={icons.success}
        size={size.icon}
        color={colors.feedback.successText}
      />
      <Text variant="body" color="secondary" style={styles.flex1}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  pagerArea: {
    flex: 1,
  },
  pageInner: {
    flex: 1,
  },
  topScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
  },
  topBar: {
    position: "absolute",
    left: space.screenX,
    right: space.screenX,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: radius.full,
  },
  buyBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    // Headroom for the fade — content dissolves before it reaches the price.
    paddingTop: spacing["3xl"],
  },
  buyFade: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    height: spacing["3xl"], // buyBar's paddingTop
  },
  buyBarInner: {
    paddingTop: spacing.sm,
    paddingHorizontal: space.screenX,
    gap: space.inlineGap,
  },
  buyCta: {
    height: 56,
    borderRadius: radius.pill,
    alignSelf: "stretch",
    // Shadow applied inline via `castShadow` — it is the brand hue, not a
    // static colour, and the legacy shadow* props never reached Android.
  },
  buyClip: {
    flex: 1,
    borderRadius: radius.pill,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.inlineGap,
    paddingHorizontal: spacing.lg,
  },
  buySweep: {
    position: "absolute",
    top: -24,
    bottom: -24,
    width: SHEEN_W,
  },
  // ── Hook ──
  hookRoot: {
    flex: 1,
    overflow: "hidden",
  },
  // The page scrolls only when its content cannot fit above the dock; when it
  // fits, flexGrow keeps the old full-height column (hookGap still spreads).
  hookScroll: {
    flex: 1,
  },
  hookFillScroll: {
    flexGrow: 1,
    paddingHorizontal: space.screenX,
  },
  hookGap: {
    flex: 1,
  },
  hookTitle: {
    marginTop: space.inlineGap,
    marginBottom: space.rowGap,
  },
  hookBlob: {
    position: "absolute",
    top: -60,
    right: -80,
    width: 260,
    height: 260,
    borderRadius: radius.full,
  },
  hookGlyph: {
    position: "absolute",
    top: 24,
    right: -56,
  },
  hookWarmth: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "45%",
  },
  matchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.inlineGap,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.chip,
    borderWidth: StyleSheet.hairlineWidth,
    marginTop: space.groupGap,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    marginTop: space.sectionGap,
  },
  stat: {
    alignItems: "flex-start",
  },
  statCentered: { alignItems: "center" },
  coverPitch: { marginTop: space.groupGap },
  storyCard: { marginTop: space.groupGap },
  coverStats: {
    alignSelf: "center",
    marginTop: space.groupGap,
  },
  statRule: {
    width: StyleSheet.hairlineWidth,
    height: 40,
  },
  hint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.inlineGap,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  // ── Shared page ──
  pagePadded: {
    flex: 1,
    paddingHorizontal: space.screenX,
  },
  pageTitle: {
    marginTop: space.titleSub,
  },
  // ── Plan / timeline ──
  planScrollWrap: {
    flex: 1,
    marginTop: space.groupGap,
  },
  planScroll: {
    flex: 1,
  },
  planTopFade: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    // Tall + gradual, to match the generous dissolve of the buy-dock fade.
    height: spacing["6xl"],
  },
  dayRow: {
    flexDirection: "row",
    gap: space.iconText,
  },
  rail: {
    width: 28,
    alignItems: "center",
  },
  node: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  line: {
    width: 2,
    flex: 1,
    marginVertical: 2,
  },
  // The question's marker: an outline where the days are filled, dashed so
  // it reads as "not a day" at a glance.
  askNode: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  dayBody: {
    flex: 1,
    // Wider row rhythm (32 tier) so the timeline breathes — the biggest lever
    // against the congested feel now that each row is a clean title + value.
    paddingBottom: spacing["3xl"],
  },
  dayDesc: {
    marginTop: space.titleSub,
  },
  // ── Offer card + checklist (shared by the purchase sheet) ──
  offerCard: {
    borderRadius: radius.card,
    borderWidth: borderWidth.thick,
    padding: spacing.xl,
  },
  offerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dealBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.chip,
  },
  offerPrice: {
    marginTop: space.groupGap,
    marginBottom: space.inlineGap,
  },
  checkList: {
    gap: space.rowGap,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.iconText,
  },
  // ── Purchase sheet ──
  sheetSurface: {
    paddingHorizontal: 0,
  },
  sheetBody: {
    gap: space.groupGap,
    // Carries the sheet's own gutter — same inset as before, but now inside the
    // scroller, so the CTA's glow has room to spread before anything clips it.
    paddingHorizontal: space.screenX,
  },
  sheetMatched: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.inlineGap,
    marginTop: space.rowGap,
  },
  saveLine: {
    marginBottom: space.inlineGap,
  },
  sheetActions: {
    gap: space.rowGap,
  },
  maybeLater: {
    alignSelf: "center",
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  flex1: {
    flex: 1,
  },
});
