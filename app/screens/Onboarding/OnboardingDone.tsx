import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ScreenView from "../../components/ScreenView";
import { useEventStore } from "../../stores/events";
import { EVENT_NAMES } from "../../stores/events/constants";
import { useOnboardingStore } from "../../stores/onboarding";
import { useUserStore } from "../../stores/user";
import { useOpenStudioStore } from "../../stores/openStudio";
import { getOffers, type OfferItem } from "../../api";
import { loadOpenCheckoutKinds } from "../../services/openCheckout";
import { showPipMoment } from "../../components/Pip";
import {
  size,
  Button,
  Gradient,
  Icon,
  icons,
  SchemeStatusBar,
  space,
  spacing,
  radius,
  Text,
  useTheme,
  withAlpha,
} from "../../design-system";
import { track } from "../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import { useOnboardingNudgeStore } from "../../stores/onboardingNudge";

/**
 * THE PAYOFF MOMENT.
 *
 * This screen used to claim "we've built a personalised practice plan for you"
 * and then show nothing — a promise the user had to take on faith, at the exact
 * moment they'd earned proof. They just answered a dozen questions about the
 * situations they find hardest; the least we can do is show what that bought
 * them.
 *
 * So: no toast while they answer (that talks about the system, not them, and
 * interrupts the flow we most need finished). One payoff here instead, in
 * their own words — "you said phone calls are hardest, here's where we'd
 * start".
 *
 * It is deliberately NOT a buy button. Tapping through would mean crossing
 * navigators mid-onboarding, and pitching a purchase in the same breath as
 * "you're all set" reads as a bait-and-switch. The same matched program is
 * waiting on Home and in the shop the moment they continue.
 */
/**
 * Fallback clearance for the single frame before the dock has measured itself:
 * fade headroom + two lg buttons + the dock's own bottom padding. Only ever
 * used pre-layout. The real number comes from `onLayout` below.
 *
 * It is a fallback and NOT a constant for a reason. This used to be a hardcoded
 * `56 + spacing["2xl"] + spacing["3xl"]`, one button's worth, while the dock
 * actually carries two whenever the server confirms completion. The dock then
 * covered ~45pt more than the ScrollView reserved, so the last line of the
 * match card sat underneath it AND could not be scrolled out: the reserve is
 * what makes the content taller than the viewport in the first place, so
 * under-reserving means there is no scroll range to recover it with.
 */
const DOCK_FALLBACK = spacing["3xl"] + 56 * 2 + spacing["4xl"];

const OnboardingDone: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const stopOnboarding = useEventStore((s) => s.emit);
  const resetOnboarding = useOnboardingStore((s) => s.resetOnboarding);
  const serverConfirmedComplete = useOnboardingStore(
    (s) => s.serverConfirmedComplete,
  );
  const markCompleted = useOnboardingNudgeStore((s) => s.markCompleted);
  const [topMatch, setTopMatch] = useState<OfferItem | null>(null);
  // Measured, never assumed: the dock is one button tall or two depending on
  // `serverConfirmedComplete`, and it owns its own safe-area padding.
  const [dockH, setDockH] = useState(0);

  // Pip's moment replaced the celebration hero and the confetti (founder 2026-11-26). Once per mount, and only when the
  // server confirmed completion: a partial save gets no celebration.
  const pipFired = useRef(false);
  useEffect(() => {
    if (!serverConfirmedComplete || pipFired.current) return;
    pipFired.current = true;
    void showPipMoment("onboarding-done");
  }, [serverConfirmedComplete]);

  // The clinical baseline is seeded in the same request that completes
  // onboarding, so by the time this screen mounts the backend can already
  // match them. If it can't, we simply say less — never invent a match.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getOffers(),
      // P5: never point at a program whose payment is still open.
      loadOpenCheckoutKinds(useUserStore.getState().user?.id ?? null).catch(
        () => ({}) as Record<string, unknown>,
      ),
    ])
      .then(([offers, open]) => {
        if (cancelled || offers.signalLevel === "none") return;
        const best = offers.items.find(
          (i) =>
            i.match?.level === "top" && !i.owned && i.match?.reason && !(i.key in open),
        );
        setTopMatch(best ?? null);
      })
      .catch((error) => {
        // A failed lookup costs the flourish, never the flow.
        console.error("[OnboardingDone] Failed to load match:", error);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const markOpenStudio = useOpenStudioStore((state) => state.mark);

  const handleFinish = () => {
    // ONLY THE SERVER CAN SAY THIS IS DONE.
    //
    // Reaching this screen means the person walked to the end of the questions.
    // It does NOT mean their answers arrived: a submit can fail, and someone
    // resumed mid-flow may still have earlier screens unanswered. This screen
    // used to assert completion regardless — flip the flag locally, wipe the
    // answers — and Home's next `fetchUser` would overwrite it from the server
    // seconds later, restoring the card with nothing left to resume from. That
    // is the "You're all set, now answer all thirteen again" loop.
    const { user, setUser } = useUserStore.getState();

    if (serverConfirmedComplete) {
      track(ANALYTICS_EVENTS.ONBOARDING_COMPLETED);

      // Mark onboarding done HERE — the actual end of the flow.
      //
      // This used to happen back on the last question, the moment the server
      // confirmed completion. But MainNavigator renders the OnboardingStack on
      // `hasCompletedOnboarding === false`, so flipping it there unmounted the
      // stack mid-flow and the navigation to the phoneme picker died with it.
      // Setting it here means the navigator swaps exactly once, on purpose.
      if (user && !user.hasCompletedOnboarding) {
        setUser({ ...user, hasCompletedOnboarding: true });
      }
      // Safe to discard now: the server is the source of truth and it agrees.
      resetOnboarding();
      // They finished, so any earlier "leave me alone" is spent. Without this a
      // skipper who later completes stays quieted forever — harmless today,
      // but it would silently suppress a future re-ask (a new flow version,
      // say) for exactly the people who did engage.
      //
      // `markCompleted` also clears the skip, so this one call covers both. It
      // additionally stamps the day, which buys the person the rest of it free
      // of any other sheet — they have just answered thirteen questions about
      // what they avoid and how much it distresses them, and the mood check
      // would otherwise open half a second after they reach Home.
      markCompleted();
    }
    // If the server did NOT confirm, everything stays exactly where it is —
    // answers, flow and resume point — so the Home card can pick up precisely
    // where this left off instead of restarting from question one.

    // Either way, let them out. Being unfinished must never trap anybody.
    //
    // The reason matters: MainNavigator marks a skip as persistent, and someone
    // who just finished has not skipped anything. Without it, `clearSkip` above
    // would be undone by the event it fires immediately afterwards.
    stopOnboarding(EVENT_NAMES.STOP_ONBOARDING, {
      reason: serverConfirmedComplete ? "completed" : "incomplete",
    });
  };

  /**
   * Same exit as Continue, plus a request to open the wardrobe once the app is
   * up. It cannot navigate there itself: `AvatarStudio` belongs to
   * `AppNavigator`, which does not exist until `handleFinish` swaps the
   * navigator out from under this screen. Marked BEFORE finishing so the swap
   * can never outrun the intent.
   */
  const handleDressUp = () => {
    markOpenStudio();
    handleFinish();
  };

  return (
    <ScreenView style={styles.screen}>
      <SchemeStatusBar />
      {/* Scheme canvas (overrides the legacy light BgWrapper gradient). */}
      <View
        style={[
          StyleSheet.absoluteFillObject,
          { backgroundColor: colors.background.canvas },
        ]}
      />
      {/*
        Scrolls only when it has to. `flexGrow: 1` + `justifyContent: center`
        keeps the celebration centred on a roomy screen, but lets the content
        extend and scroll on a short one. It used to be a plain centred View
        with `paddingTop: 0`, so on an iPhone SE the block overflowed equally at
        both ends and the "You're all set!" heading was clipped underneath the
        status bar — the payoff line, hidden at the payoff moment.
      */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: insets.top + spacing.xl,
            // Reserve the dock's MEASURED height (fade headroom, both buttons
            // and its safe-area padding are all inside it) so the last line of
            // the match card can always be scrolled clear of the floating
            // button instead of resting permanently underneath it. No
            // `insets.bottom` here: the dock already carries it, and adding it
            // again would double-count.
            paddingBottom: (dockH || DOCK_FALLBACK) + spacing.md,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* The heading states a FACT, so it has to be one. Celebrating a
            completion the server rejected is worse than saying nothing: the
            card reappears moments later and contradicts it. */}
        <Text variant="display">
          {serverConfirmedComplete ? "You're all set!" : "Saved so far"}
        </Text>

        {/* Only the FAILURE line survives here. The two success variants said
            nothing the screen below does not already say better, and the
            celebration now has its own line under the character. A partial save
            still needs explaining, so that one stays. */}
        {!serverConfirmedComplete ? (
          <Text variant="body" color="secondary">
            A few answers didn&apos;t reach us. What you&apos;ve told us is saved. Pick it
            up any time from home.
          </Text>
        ) : null}

        {/* Pip's moment replaced the celebration hero here (founder 2026-11-26). */}

        {topMatch ? (
          <View
            style={[
              styles.matchCard,
              {
                backgroundColor: colors.surface.default,
                borderColor: withAlpha(colors.action.primary, 0.4),
              },
            ]}
          >
            <View style={styles.matchHeader}>
              {/* `text.accent`, not the `action.primary` fill: the brand orange
                  is a CTA ground, and as an 18pt glyph or a 13pt label on the
                  paper card it measures 2.22:1. The accent cut is per-scheme —
                  bright on ink, AA amber on paper — so the reading survives. */}
              <Icon
                name={icons.roadmap}
                size={size.iconSm}
                color={colors.text.accent}
              />
              <Text variant="eyebrow" color={colors.text.accent}>
                MATCHED TO YOU
              </Text>
            </View>

            <Text variant="h3" color="primary">
              {topMatch.title}
            </Text>

            <Text variant="bodySm" color="secondary">
              {topMatch.match?.reason}
            </Text>

            <Text variant="caption" color="tertiary">
              You&apos;ll find it on your home screen.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Floating dock — the CTA sits ON the canvas, not in a boxed footer.
          The gradient dissolves scrolling content into the background before it
          reaches the button, so nothing ever ghosts through it or collides with
          it. Same recipe as the buy dock in ProgramSalesFlow. */}
      <View
        style={styles.dock}
        pointerEvents="box-none"
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h !== dockH) setDockH(h);
        }}
      >
        <Gradient
          colors={[
            withAlpha(colors.background.canvas, 0),
            colors.background.canvas,
            colors.background.canvas,
          ]}
          locations={[0, 0.45, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.dockFade}
          pointerEvents="none"
        />
        <View
          style={[
            styles.dockInner,
            { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md },
          ]}
        >
          <Button label="Continue" onPress={handleFinish} />
          {/* Offered only on a real completion: there is nothing to dress up
              for if their answers did not land, and the screen is asking them
              to come back and finish instead. */}
          {serverConfirmedComplete ? (
            <Button
              label="Dress your character"
              variant="ghost"
              onPress={handleDressUp}
            />
          ) : null}
        </View>
      </View>

      {/* Pip's moment replaced the full-screen confetti (founder 2026-11-26). */}
    </ScreenView>
  );
};

export default OnboardingDone;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  scroll: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: space.screenX,
    // Deliberately NOT `justifyContent: "center"`.
    //
    // Centring a scroll container whose content OVERFLOWS pushes the overflow
    // out at BOTH ends — and the half above the top spills past scroll offset
    // 0, where nothing can ever scroll it back into view. On an iPhone SE that
    // permanently ate the "You're all set!" heading behind the status bar: the
    // payoff line, hidden at the payoff moment, with no way to reach it.
    // This screen always has enough content to fill the viewport, so the
    // centring bought nothing and cost the headline.
    justifyContent: "flex-start",
    gap: space.sectionGap,
  },
  matchCard: {
    borderRadius: radius.card,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  matchHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    // Headroom so the dissolve finishes above the button.
    paddingTop: spacing["3xl"],
  },
  dockFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    // Begin the dissolve well above the dock: behind the CTA the backing is
    // fully opaque, so the button always reads at full contrast.
    top: -spacing["4xl"],
  },
  dockInner: {
    paddingHorizontal: space.screenX,
  },
});
