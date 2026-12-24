import React, { useContext, useEffect, useState } from "react";
import { AuthContext } from "../contexts/AuthContext";
import { StyleSheet, View } from "react-native";
import { Spinner, useTheme } from "../design-system";
import AppNavigator from "./AppNavigator";
import AuthNavigator from "./AuthNavigator";
import OnboardingStackNavigator from "./stacks/OnboardingStack";

import { useEventStore } from "../stores/events";
import { EVENT_NAMES } from "../stores/events/constants";
import { useUserStore } from "../stores/user";
import {
  isOnboardingQuieted,
  useOnboardingNudgeStore,
} from "../stores/onboardingNudge";
import { useOnboardingDraftStore } from "../stores/onboardingDraft";
import { useSendLateAnswers } from "./useSendLateAnswers";
import { useSendStartAnswers } from "./useSendStartAnswers";

export default function MainNavigator() {
  console.log("main navigator loaded..");
  const { isLoggedIn, logout } = useContext(AuthContext);
  const { colors } = useTheme();
  const { user } = useUserStore();
  const userId = user?.id;

  const { events, clear } = useEventStore();

  // PREVENTS AUTO-ONBOARDING AFTER A SKIP — PERSISTED, not per-session.
  //
  // This was `useState(false)`, so it died with the process and the latch below
  // re-forced the questionnaire over the whole app on every cold start. A skip
  // bought exactly one session. See stores/onboardingNudge for why that matters
  // more here than in most apps.
  const skippedAt = useOnboardingNudgeStore((s) => s.skippedAt);
  const markSkipped = useOnboardingNudgeStore((s) => s.markSkipped);
  const suppressAutoOnboarding = isOnboardingQuieted({ skippedAt });

  // WAIT FOR STORAGE BEFORE LATCHING.
  //
  // The nudge store rehydrates asynchronously, so `skippedAt` reads null on the
  // first frames — and the latch effect below would fire in that window and
  // re-force onboarding for a skipper anyway, making the whole fix silently
  // useless. Same shape as AuthNavigator's gate, but applied to the EFFECT and
  // not the render: returning null here would blank the entire app.
  const [nudgeHydrated, setNudgeHydrated] = useState(() =>
    useOnboardingNudgeStore.persist.hasHydrated(),
  );
  useEffect(() => {
    if (nudgeHydrated) return;
    const unsub = useOnboardingNudgeStore.persist.onFinishHydration(() =>
      setNudgeHydrated(true),
    );
    // Guard against hydration completing between the read above and this
    // subscription, which would otherwise wait forever.
    if (useOnboardingNudgeStore.persist.hasHydrated()) setNudgeHydrated(true);
    return unsub;
  }, [nudgeHydrated]);

  // when user actively asks to open onboarding (card press) we force it
  const [forceOnboarding, setForceOnboarding] = useState(false);

  useEffect(() => {
    if (!events || events.length === 0) return;
    console.log("MainNavigator EVENTS:", events);

    for (const event of events) {
      console.log("MainNavigator handling event:", event.name);

      if (event.name === EVENT_NAMES.START_ONBOARDING) {
        console.log("→ START_ONBOARDING matched");
        setForceOnboarding(true);
        // NOTE: the skip is deliberately NOT cleared here. Opening the card to
        // answer a few more questions must not re-arm the full-screen takeover
        // they already declined. Only finishing clears it.
        clear(EVENT_NAMES.START_ONBOARDING);
      }

      if (event.name === EVENT_NAMES.STOP_ONBOARDING) {
        console.log("→ STOP_ONBOARDING matched");
        setForceOnboarding(false);
        // Persisted, so leaving unfinished is honoured for good rather than
        // until the next launch. The Home card still carries whatever is left.
        //
        // NOT when they finished. Both exits emit this same event, and marking
        // a completer as "skipped" is wrong even though it is inert today
        // (`hasCompletedOnboarding` keeps the latch off anyway). It would bite
        // the moment a new flow version legitimately resets completion — the
        // people who DID engage would be the ones silently quieted.
        if (event.detail?.reason !== "completed") markSkipped();
        clear(EVENT_NAMES.STOP_ONBOARDING);
      }

      if (event.name === EVENT_NAMES.USER_LOGGED_OUT) {
        console.log("→ USER_LOGGED_OUT matched");
        logout();
        clear(EVENT_NAMES.USER_LOGGED_OUT);
      }
    }
  }, [events, clear, logout]);

  // A `fetchAllTrends()` on login lived here, pulling the clinical domain
  // scores that drew the Growth Profile. Nothing renders those any more, so it
  // was a network round-trip on every login whose result nobody read — and the
  // store, its selectors and the overallState API layer went with it.
  //
  // The backend still computes and returns this data; the client simply
  // ignores the fields. Whatever replaces the progress view will bring its own
  // shapes rather than inheriting these.

  // THE START ANSWERS GO TO THE ACCOUNT, as soon as there is one. Not from the
  // sign-in screen: signing in unmounts it mid-request. After a failure the
  // answers stay on the phone and the next open tries again.
  const draftCompleted = useOnboardingDraftStore((s) => s.completedAt);

  const [draftHydrated, setDraftHydrated] = useState(() =>
    useOnboardingDraftStore.persist.hasHydrated(),
  );
  useEffect(() => {
    if (draftHydrated) return;
    const unsub = useOnboardingDraftStore.persist.onFinishHydration(() => setDraftHydrated(true));
    if (useOnboardingDraftStore.persist.hasHydrated()) setDraftHydrated(true);
    return unsub;
  }, [draftHydrated]);
  const sending = useSendStartAnswers(isLoggedIn, userId, draftHydrated);
  useSendLateAnswers(isLoggedIn);

  // An account without start answers is asked, once. Not while finished answers
  // still wait on the phone, and not before storage has said what it holds.
  const askNow =
    nudgeHydrated &&
    draftHydrated &&
    !suppressAutoOnboarding &&
    !draftCompleted &&
    user?.hasCompletedOnboarding === false;

  // Latched: a refresh of the user must not take the questions away halfway.
  useEffect(() => {
    if (askNow) setForceOnboarding(true);
  }, [askNow]);

  // -----------------------------
  // Routing decision
  // -----------------------------
  if (!isLoggedIn) return <AuthNavigator />;

  if (sending) {
    return (
      <View style={[styles.wait, { backgroundColor: colors.background.canvas }]}>
        <Spinner />
      </View>
    );
  }

  if (forceOnboarding || askNow) return <OnboardingStackNavigator />;

  // Default app flow
  return <AppNavigator />;
}

const styles = StyleSheet.create({ wait: { flex: 1, alignItems: "center", justifyContent: "center" } });
