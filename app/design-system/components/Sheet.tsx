import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Modal,
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  ViewStyle,
  Dimensions,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { useTheme } from "../useTheme";
import { OnCard } from "../ground";
import { useKeyboardInset } from "../useKeyboardInset";
import { radius, space, size, spacing } from "../primitives/scale";
import { duration } from "../motion";
import { inPullZone, isPull, pullCloses } from "../sheetPull";
import {
  hasOpenModalExcept,
  useNativeModalStore,
} from "../../stores/nativeModal";
import { relativeLuminance } from "../utils/contrast";
import { withAlpha } from "../utils/color";
import { Text } from "./Text";
import { Gradient } from "./Gradient";

const { height: SCREEN_H } = Dimensions.get("window");
/** The bar on headerless sheets. Pull it down to close (see sheetPull.ts). */
const GRAB_HANDLE = { w: 40, h: 5 } as const;
/** How long a pulled-down sheet waits for its owner to close it before it comes back up. Long enough for an owner that
 *  closes by leaving its screen, so that sheet never bounces up on its way out. */
const REFUSED_MS = 400;

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Optional header title (left-aligned), floats above the card on the backdrop. */
  title?: string;
  /** Optional header actions (right) — typically one or two <IconButton>s. */
  right?: React.ReactNode;
  /**
   * A control pinned below the scroll area, always in reach.
   *
   * Same name and same job as `Page`'s footer, for the same reason: a commit
   * button placed at the END of long content is only found by people who
   * scroll to the bottom, and a picker whose list is taller than the sheet
   * hides its own "Done". Anything here stays put while the content moves.
   *
   * For ONE primary action. A footer that grows into a toolbar is a sign the
   * sheet wants to be a screen.
   */
  footer?: React.ReactNode;
  /** Override the sheet surface color (e.g. an accent for a themed guide). */
  color?: string;
  /** Fill the sheet surface with a gradient instead of a solid color (e.g. to match
   *  a parent gradient card). Takes precedence over `color`. */
  gradientColors?: readonly [string, string, ...string[]];
  /** Fires once the sheet has FULLY animated out and unmounted. Use this to run
   *  navigation after a close — the sheet is a native Modal, so navigating while
   *  it is still visible leaves it on top of (or lingering over) the new screen. */
  onDismissed?: () => void;
  contentStyle?: ViewStyle;
  /** Something that rises out of the sheet's top edge and slides with it (Pip on the quiz answer sheet). It is drawn
   *  BEHIND the card, so the card's top edge hides its lower part; `aboveOverlap` px of it sit behind the card.
   *  A function gets the free height between the sheet's top and the status bar, so it can shrink or step aside when a
   *  tall sheet leaves little room (it must never be cut off at the top). */
  above?: React.ReactNode | ((spaceAbove: number) => React.ReactNode);
  aboveOverlap?: number;
  /** Art painted on the sheet's own surface, behind the content, edge to edge. Clipped to the rounded top. */
  art?: React.ReactNode;
  /**
   * Defer presenting until no other native modal is open, to avoid the iOS
   * two-native-Modal touch freeze. Use for root-mounted sheets that fire on
   * events (e.g. OutcomeModal). Default false = present immediately (unchanged).
   */
  exclusive?: boolean;
  /**
   * What sits behind the card. "dim" keeps the screen visible under the overlay
   * scrim, the way the store's own payment sheet does; a black void behind a
   * sheet read as the page having gone (Android, 8-9 Nov 2026). "opaque" hides
   * the screen. Default: dim, except a sheet with a header (title/right), which
   * stays opaque because its header floats on the backdrop and needs a plain
   * surface to stay readable.
   */
  backdrop?: "opaque" | "dim";
  /**
   * A layer over the whole window, the sheet included. It takes no touches.
   * While it is set, the sheet closes without its slide. Put the same picture
   * up in the app before closing, because the layer goes with the window.
   */
  overlay?: React.ReactNode;
}

/** Bottom-sheet modal: backdrop (dim, or opaque under a header) that fades in place (never slides), the
 * card + optional header slide up together. Tap the backdrop, or pull the top down, to close: both call `onClose` and
 * nothing else, so a sheet that ignores one ignores the other. */
export const Sheet: React.FC<SheetProps> = ({
  visible,
  onClose,
  children,
  art,
  title,
  right,
  color,
  gradientColors,
  onDismissed,
  footer,
  contentStyle,
  above,
  aboveOverlap = 0,
  exclusive = false,
  backdrop: backdropProp,
  overlay,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardInset();
  const winH = useWindowDimensions().height;
  // the sliding unit's height (header + card), for the free space above it (see `above`)
  const [unitH, setUnitH] = React.useState(0);
  const spaceAbove = Math.max(0, winH - insets.top - keyboardInset - unitH);
  const sheetId = useId();
  const hasHeader = !!(title || right);
  const backdropKind = backdropProp ?? (hasHeader ? "opaque" : "dim");

  // Keep the latest callback in a ref so the exit-animation effect never needs it
  // in its deps (an inline closure would otherwise re-run the animation each render).
  const onDismissedRef = useRef(onDismissed);
  onDismissedRef.current = onDismissed;
  const coveredRef = useRef(false);
  coveredRef.current = !!overlay;
  const [emptied, setEmptied] = useState(false);

  // The grab handle must read on whatever surface the sheet uses: a bright
  // accent fill needs a dark handle, the default dark card a light one.
  const surface = gradientColors?.[0] ?? color ?? colors.surface.elevated;
  const handleColor =
    relativeLuminance(surface) > 0.18 ? colors.text.onInverse : colors.border.strong;

  const [mounted, setMounted] = useState(visible && !exclusive);
  const translateY = useRef(new Animated.Value(SCREEN_H)).current;
  const backdrop = useRef(new Animated.Value(0)).current;
  // Reduced motion: keep the backdrop opacity fade, drop the slide (the sheet appears
  // in place). Emil's rule — keep opacity, remove transform/position.
  const reduced = useReducedMotion();

  // --- pull down to close ---
  const live = useRef({ visible, onClose, header: 0, scrolls: false });
  live.current.visible = visible;
  live.current.onClose = onClose;
  const box = useRef({ top: 0, height: 0 }).current;
  const scroll = useRef({ view: 0, content: 0 }).current;
  const measureScroll = (part: Partial<typeof scroll>) => {
    Object.assign(scroll, part);
    live.current.scrolls = scroll.content > scroll.view + 1;
  };
  // Set from the moment a pull closes the sheet until it is gone or has come back up.
  const pulledRef = useRef(false);
  const refusedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const pan = useMemo(() => {
    const back = () => {
      pulledRef.current = false;
      // A sheet that is closing owns the slide. Touching it here would stop the exit, and the sheet would never go away.
      if (!live.current.visible) return;
      if (reducedRef.current) return translateY.setValue(0);
      Animated.timing(translateY, {
        toValue: 0,
        duration: duration.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    };
    const canStartAt = (pageY: number) =>
      live.current.visible &&
      !pulledRef.current &&
      inPullZone({
        fromTop: pageY - box.top,
        header: live.current.header,
        scrolls: live.current.scrolls,
        typing: Keyboard.isVisible(),
      });
    // `from` is how far the finger had gone when the pull began, so the sheet never jumps to catch up. null: not a pull.
    let from: number | null = null;
    // With the keyboard up, people pull down to put it away, not to throw away what they typed. So the first pull does
    // only that, and the sheet stays.
    let hidKeyboard = false;
    return PanResponder.create({
      // RN's Modal takes every touch as it lands, and then nobody inside it is asked about moves. So the top strip has to
      // take its own. Only the strip: a touch anywhere else is left exactly as it was.
      onStartShouldSetPanResponder: (e) => canStartAt(e.nativeEvent.pageY),
      // A finger that landed on a button in the strip: the button keeps the tap, a downward pull is ours.
      onMoveShouldSetPanResponder: (_, g) => isPull(g.dx, g.dy, g.numberActiveTouches) && canStartAt(g.moveY - g.dy),
      // Never lock native scrolling (Android), whatever the finger is on.
      onShouldBlockNativeResponder: () => false,
      onPanResponderGrant: () => {
        from = null;
        hidKeyboard = false;
      },
      onPanResponderMove: (_, g) => {
        if (!live.current.visible || hidKeyboard) return;
        if (from === null) {
          if (!isPull(g.dx, g.dy, g.numberActiveTouches)) return;
          if (Keyboard.isVisible()) {
            hidKeyboard = true;
            Keyboard.dismiss();
            return;
          }
          from = g.dy;
        }
        translateY.setValue(Math.max(0, g.dy - from));
      },
      onPanResponderRelease: (_, g) => {
        if (from === null || !live.current.visible) return;
        if (!pullCloses(g.dy, g.vy, box.height)) return back();
        pulledRef.current = true;
        refusedTimer.current = setTimeout(back, REFUSED_MS);
        live.current.onClose();
      },
      onPanResponderTerminate: () => {
        if (from !== null) back();
      },
    });
  }, [translateY, box]);
  useEffect(() => () => { if (refusedTimer.current) clearTimeout(refusedTimer.current); }, []);

  // NOTE: this sheet runs on the RN `Animated` engine (not Reanimated), so it can't
  // consume the Reanimated `easing.*` bezier worklets. Durations ARE tokenized
  // (`duration.fast`/`sheetIn`/`sheetOut`); the curves use RN's native out/in-cubic as
  // the engine-local analog of `easing.out`/`easing.in`. This is the one motion
  // engine-boundary exception (cf. the count-up rAF in AnimatedNumber).
  useEffect(() => {
    if (refusedTimer.current) clearTimeout(refusedTimer.current);
    const pulled = pulledRef.current;
    pulledRef.current = false;
    if (visible) {
      let cancelled = false;
      let unsub: (() => void) | undefined;

      const present = () => {
        if (cancelled) return;
        unsub?.();
        unsub = undefined;
        // Register synchronously before mounting so a second pending exclusive
        // modal, notified in the same registry update, sees us as open and waits.
        useNativeModalStore.getState().register(sheetId);
        setMounted(true);
        if (reduced) translateY.setValue(0);
        Animated.parallel([
          Animated.timing(backdrop, {
            toValue: 1,
            duration: duration.fast,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          ...(reduced
            ? []
            : [
                Animated.timing(translateY, {
                  toValue: 0,
                  duration: duration.sheetIn,
                  easing: Easing.out(Easing.cubic),
                  useNativeDriver: true,
                }),
              ]),
        ]).start();
      };

      if (exclusive && hasOpenModalExcept(sheetId)) {
        // Another native modal is open — wait for the registry to clear.
        unsub = useNativeModalStore.subscribe(() => {
          if (!cancelled && !hasOpenModalExcept(sheetId)) present();
        });
      } else {
        present();
      }

      return () => {
        cancelled = true;
        unsub?.();
      };
    } else if (coveredRef.current) {
      // Empty the window first, then close it. iOS keeps a picture of a Modal as
      // it closes and can show it again when the NEXT one closes, so a full
      // layer here would flash up later, on some other sheet.
      backdrop.setValue(0);
      translateY.setValue(SCREEN_H);
      setEmptied(true);
      const t = setTimeout(() => {
        setMounted(false);
        setEmptied(false);
        onDismissedRef.current?.();
      }, duration.fast);
      return () => clearTimeout(t);
    } else {
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 0,
          duration: duration.fast,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        ...(reduced
          ? []
          : [
              Animated.timing(translateY, {
                toValue: SCREEN_H,
                duration: duration.sheetOut,
                // After a pull it is already moving: an ease-in would stop it for a moment first.
                easing: pulled ? Easing.out(Easing.quad) : Easing.in(Easing.cubic),
                useNativeDriver: true,
              }),
            ]),
      ]).start(({ finished }) => {
        if (finished) {
          if (reduced) translateY.setValue(SCREEN_H);
          setMounted(false);
          onDismissedRef.current?.();
        }
      });
    }
  }, [visible, backdrop, translateY, reduced, exclusive, sheetId]);

  // Deregister once the native Modal is gone (exit finished, or unmount).
  useEffect(() => {
    if (!mounted) useNativeModalStore.getState().unregister(sheetId);
  }, [mounted, sheetId]);
  useEffect(
    () => () => useNativeModalStore.getState().unregister(sheetId),
    [sheetId],
  );

  if (!hasHeader) live.current.header = 0;
  if (!mounted) return null;

  // What the fade must end on: the bottom of a gradient sheet, or its solid
  // surface. Getting this wrong shows up as exactly the band the fade exists to
  // avoid.
  const footerBase = gradientColors
    ? gradientColors[gradientColors.length - 1]
    : color ?? colors.surface.elevated;

  const contentPad = {
    paddingHorizontal: space.screenX,
    paddingTop: hasHeader ? space.screenX : spacing.md,
  };
  const innerContent = (
    <>
      {!hasHeader ? (
        <View
          style={{
            width: GRAB_HANDLE.w,
            height: GRAB_HANDLE.h,
            borderRadius: radius.full,
            backgroundColor: handleColor,
            alignSelf: "center",
            marginBottom: spacing.lg,
          }}
        />
      ) : null}
      {/*
        THE FOOTER IS IN FLOW, NOT FLOATING OVER THIS.

        It used to be absolutely positioned, with the scroll area padded by the
        footer's measured height so content could pass behind it. That reserve
        is correct while the content scrolls and is pure dead space when it does
        not: a two-line sheet came out tall and empty with its buttons stranded
        at the bottom of a void, because the gap was never a chosen space — it
        was whatever was left after the reserve.

        In flow, the card is content + footer and nothing else, so a short sheet
        is short. A tall one is capped by the card's own maxHeight, this wrapper
        shrinks, and the footer stays put because it is the sibling below it.
        The fade survives (see below), so content still dissolves rather than
        being cut by a band.
      */}
      <View style={styles.scrollWrap}>
        <ScrollView
          bounces={false}
          onLayout={(e) => measureScroll({ view: e.nativeEvent.layout.height })}
          onContentSizeChange={(_, h) => measureScroll({ content: h })}
          showsVerticalScrollIndicator={false}
          /**
           * WITHOUT THIS, EVERY CONTROL IN A SHEET IS DEAD WHILE THE KEYBOARD
           * IS UP.
           *
           * The default is `"never"`: the scroll view swallows the first tap to
           * dismiss the keyboard, and the child under the finger never sees it.
           * So a sheet with a text input has a submit button that does nothing
           * on the first press, and looks broken rather than busy. `"handled"`
           * delivers the tap to the child and only dismisses the keyboard if
           * nothing handled it.
           *
           * It is set HERE rather than at a call site because it is true of
           * every sheet that will ever hold an input, and because the bug is
           * invisible on a simulator with a hardware keyboard attached, which
           * is exactly where it will be tested.
           */
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingBottom: footer
              ? spacing.md
              : Math.max(insets.bottom + spacing.lg, spacing["3xl"]),
          }}
        >
          {/* A sheet is one big card, so what stands in it is filled like it is on a card. */}
          <OnCard>{children}</OnCard>
        </ScrollView>
        {/* NEVER AN OPAQUE BAND. A solid bar with a rule across the top cuts the
            list in half and leaves what is under it looking chopped rather than
            continued. The app's answer everywhere else — `Page`'s footer, the
            recorder dock — is a fade, so content dissolves into the surface
            before it reaches the control.

            `footerBase`, not `scrimDown`, which is canvas-relative and would lay
            a near-black smudge over an elevated surface. `start`/`end` are
            explicit because `Gradient` otherwise falls back to the brand token's
            DIAGONAL direction, and a one-off vertical fade would silently run
            corner to corner. */}
        {footer ? (
          <View pointerEvents="none" style={styles.footerFade}>
            <Gradient
              colors={[withAlpha(footerBase, 0), withAlpha(footerBase, 0.92), footerBase]}
              locations={[0, 0.45, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : null}
      </View>
      {footer ? (
        <View
          style={[
            styles.footerRow,
            // The safe area belongs to whatever is actually last on screen.
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <OnCard>{footer}</OnCard>
        </View>
      ) : null}
    </>
  );

  // `statusBarTranslucent` below is REQUIRED, not cosmetic. Measured on Android
  // 16: without it this dialog gets its own window that is NOT edge-to-edge
  // (own insets t0 b0), while the `insets` used above come from the HOST window
  // via React context and report the full nav bar (b48) — so the sheet would pad
  // for a bar its own window already clears, double-padding every one of its ~40
  // call sites. With it, the dialog window matches the host and the existing
  // inset maths is correct. It also makes the backdrop cover the status bar
  // instead of stopping short of it.
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}
    >
      {/*
        ANDROID GETS NO `behavior`, ON PURPOSE.

        It used to be `"height"`, which shrinks this view by the keyboard's
        height. That is correct only when the window itself does NOT already
        resize — and under `edgeToEdgeEnabled` the reverse assumption inside
        KeyboardAvoidingView goes wrong: it kept a stale reduced height after
        the IME closed, so the card (capped at 0.85 of the SCREEN, not of this
        box) outgrew its container and, in a `flex-end` column, overflowed
        UPWARDS — pushing the header, and with it the Save and close buttons,
        off the top of the screen. Reproduced on Edit Profile by opening the
        phone-number numpad and dismissing it.

        Android is handled instead by `keyboardInset` below, which is the same
        mechanism `Page`'s footer already uses for edge-to-edge: pad the bottom
        of the container by the real IME height, so the bottom-anchored card
        lifts above the keyboard and its available height shrinks by exactly
        the same amount. iOS keeps `padding`, unchanged.
      */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          // A ceiling, not a gap: `flex-end` means this only bites once the
          // sheet is tall enough to reach the top, and it keeps the header out
          // from under the status bar when it does.
          paddingTop: insets.top,
          paddingBottom: keyboardInset,
        }}
      >
        {/* Backdrop: fades in place, never slides. Dim, or opaque under a header. */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor:
                backdropKind === "dim"
                  ? colors.overlay.scrim
                  : colors.background.sunken,
              opacity: backdrop,
            },
          ]}
        />
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        {/* Header + card slide up together as one unit. */}
        {/* `flexShrink` is what keeps the header on screen. Without it this
            unit takes its content height whatever the container has left, and
            a `flex-end` column spills the excess off the TOP — the header is
            the first thing to go. */}
        <Animated.View
          {...pan.panHandlers}
          style={{ flexShrink: 1, transform: [{ translateY }] }}
          onLayout={(e) => {
            const { y, height } = e.nativeEvent.layout;
            box.top = y;
            box.height = height;
            if (above) setUnitH(height);
          }}
        >
          {above && unitH > 0 ? (
            // zero height: takes no room in the sheet; its child hangs upward from the card's top edge
            <View pointerEvents="none" style={{ height: 0, overflow: "visible", zIndex: 0 }}>
              <View style={{ position: "absolute", left: 0, right: 0, bottom: -aboveOverlap, alignItems: "center" }}>{typeof above === "function" ? above(spaceAbove + aboveOverlap) : above}</View>
            </View>
          ) : null}
          {hasHeader ? (
            <View style={styles.header} onLayout={(e) => { live.current.header = e.nativeEvent.layout.height; }}>
              {/* The title yields to the actions, never the other way round: a
                  long title with two buttons beside it used to push the close
                  button off the right edge of the screen. */}
              {title ? (
                <Text variant="h2" style={styles.title}>
                  {title}
                </Text>
              ) : (
                <View style={{ flex: 1 }} />
              )}
              {right ? <View style={styles.actions}>{right}</View> : null}
            </View>
          ) : null}

          {gradientColors ? (
            // Gradient surface: overflow-clip the rounded top; the gradient fills
            // edge-to-edge behind an inner padded wrapper. (overflow:hidden drops the
            // iOS shadow — fine, a bright sheet reads on the dark backdrop regardless.)
            <View
              style={[
                {
                  borderTopLeftRadius: radius.pill,
                  borderTopRightRadius: radius.pill,
                  flexShrink: 1,
                  maxHeight: SCREEN_H * 0.85,
                  overflow: "hidden",
                  backgroundColor: gradientColors[0],
                },
                contentStyle,
              ]}
            >
              <Gradient colors={gradientColors} style={StyleSheet.absoluteFill} />
              <View style={contentPad}>{innerContent}</View>
            </View>
          ) : (
            <View
              style={[
                {
                  backgroundColor: color ?? colors.surface.elevated,
                  borderTopLeftRadius: radius.pill,
                  borderTopRightRadius: radius.pill,
                  ...contentPad,
                  flexShrink: 1,
                  maxHeight: SCREEN_H * 0.85,
                },
                contentStyle,
              ]}
            >
              {art ? (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    { overflow: "hidden", borderTopLeftRadius: radius.pill, borderTopRightRadius: radius.pill },
                  ]}
                >
                  {art}
                </View>
              ) : null}
              {innerContent}
            </View>
          )}
        </Animated.View>
      </View>
      </KeyboardAvoidingView>
      {overlay && !emptied ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {overlay}
        </View>
      ) : null}
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: size.backBtn,
    paddingHorizontal: space.screenX,
    paddingBottom: space.groupGap,
  },
  title: { flex: 1, flexShrink: 1 },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.inlineGap,
  },
  // Shrinks so the footer below it always fits; grows only as far as its own
  // content needs. This is what lets a short sheet be short.
  scrollWrap: { flexShrink: 1 },
  // In flow under the scroll area, on the same gutter as the content, so no
  // negative-margin arithmetic decides where the controls sit.
  footerRow: { paddingTop: space.rowGap },
  // Pinned to the BOTTOM OF THE SCROLL AREA now rather than to the sheet, so it
  // fades the last of the content into the surface just above the controls.
  footerFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: space.sectionGap,
  },
});
