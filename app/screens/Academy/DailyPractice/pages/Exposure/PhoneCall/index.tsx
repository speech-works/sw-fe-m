import { useNavigation, useRoute } from "@react-navigation/native";
import axios from "axios";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
// Server-driven scenario glyphs are FontAwesome names (e.g. "robot"), matching
// how the shared CallingWidget renders the same value — a scoped vendor-icon
// exception, not part of the Fluent DS set.
import FA5Icon from "react-native-vector-icons/FontAwesome5";
import { WS_BASE_URL } from "../../../../../../api/constants";
import { getPhoneCallScenarios } from "../../../../../../api/dailyPractice";
import {
  ExposurePracticeType,
  PhoneCallScenario,
} from "../../../../../../api/dailyPractice/types";
import CallingWidget from "../../../../../../components/CallingWidget";
import WalletChip from "../../../../../../components/WalletChip";
import NoCallsSheet from "../../../../../../components/NoCallsSheet";
import {
  PhoneCallEDPStackNavigationProp,
  PhoneCallEDPStackParamList,
  PhoneCallEDPStackRouteProp,
} from "../../../../../../navigators/stacks/ExploreStack/DailyPracticeStack/ExposureStack/PhoneCallStack/types";
import { useUserStore } from "../../../../../../stores/user";
import { CharmArt } from "../../../../../../components/Friends/CharmArt";
import { CharmPick } from "../../../../../../components/Friends/CharmPick";
import { FRIENDS, type FriendId } from "../../../../../../friends/friends";
import { isAwake } from "../../../../../../friends/game";
import { ANALYTICS_EVENTS } from "../../../../../../util/analytics/analyticsEvents";
import { track } from "../../../../../../util/analytics/postHog";
import { useFriendsStore } from "../../../../../../stores/friends";
import { useAICallConsentStore } from "../../../../../../stores/aiCallConsent";
import AICallConsentModal from "../../../../../../components/AICallConsentModal";
import { postAiCallConsent } from "../../../../../../api/users";
import { getWallet } from "../../../../../../api";
import {
  precheckCallAllowance,
  within,
} from "../../../../../../util/functions/callAllowance";
import {
  Text,
  Sheet,
  useTheme,
  spacing,
  radius,
  useNavBarInset,
} from "../../../../../../design-system";
import { showErrorBottomSheet } from "../../../../../../util/functions/bottomSheet";
import { useMarkActivityStart } from "../../../../../../hooks/useMarkActivityStart";
import { notifyPackBlockActivityReplaced } from "../../../../../../utils/packActivityNavigation";
const RINGING_SOUND_FILE = require("../../../../../../assets/sounds/dial-tone_us.wav");

import {
  abortPracticeActivity,
  completePracticeActivity,
} from "../../../../../../api";
import { getCallOutcome, type CallOutcome } from "../../../../../../api/practiceActivities/callOutcome";
import { PracticeActivityContentType } from "../../../../../../api/practiceActivities/types";
import { useActivityStore } from "../../../../../../stores/activity";

import { afterOurFailure, callWorked, type StoppedState } from "../../../../../../util/functions/callStopped";
import { runIntent } from "../../../../../Home/components/IdentityBlock/PriorityCard/intents";
import { goHome } from "../../../../../../util/functions/navigation";
import { useConfirmOnExit } from "../../../../../../hooks/useConfirmOnExit";
import DonePractice from "../../../components/DonePractice";
import PhoneCallReport from "./Report";
import CallReflection from "./CallReflection";
import { RealOne, type OwnCallParam } from "../../../../../HardMoments/OwnCall";
import { OWN_CALL_ID } from "../../../../../../constants/ownCall";

const goHomeSoon = () => void setTimeout(goHome, 0);

const PhoneCall = () => {
  const navigation =
    useNavigation<
      PhoneCallEDPStackNavigationProp<keyof PhoneCallEDPStackParamList>
    >();
  const { user } = useUserStore();
  const { updateActivity } = useActivityStore();
  const insets = useSafeAreaInsets();
  const navBarInset = useNavBarInset();
  const { colors } = useTheme();
  // Phone Call = the "purple" accent from the Exposure hub card.
  const accentColor = colors.accent.purple;
  // Colored foreground (the scenario icon) needs the per-scheme legible cut, not
  // the bright fill base which collapses to ~2:1 on the light canvas.
  const accentFg = colors.accentText.purple;
  const onAccentColor = colors.accentOn.purple;

  // One-time disclosure before the first AI conversation (voice is streamed to
  // a third-party AI partner). Hydration-guarded to avoid a flash for users who
  // have already acknowledged it.
  const aiConsented = useAICallConsentStore((s) => s.consented);
  const markAICallConsented = useAICallConsentStore((s) => s.markConsented);
  const [consentHydrated, setConsentHydrated] = useState(
    useAICallConsentStore.persist.hasHydrated(),
  );
  useEffect(() => {
    const unsub = useAICallConsentStore.persist.onFinishHydration(() =>
      setConsentHydrated(true),
    );
    return unsub;
  }, []);

  // Local mark keeps the offline/first-run gate working; the server POST is
  // best-effort so a reinstall/re-login doesn't re-prompt someone who already
  // consented (production-readiness pass, WS5).
  const handleAiCallConsentAcknowledge = () => {
    markAICallConsented();
    postAiCallConsent().catch(() => {});
  };

  // Consent is affirmative-only: declining (backdrop tap, back, or "Not now")
  // must NOT record consent and must take the user out of the AI-call flow —
  // no consent, no call (production-readiness hardening).
  // Close first, leave once it has gone. See `onDismissed` on the modal.
  const handleAiCallConsentDecline = () => setConsentDeclined(true);

  // Extract packContext from route params (if available) - requires casting as it might not be in the type def yet
  const route = useRoute<PhoneCallEDPStackRouteProp<"PhoneCallScreen">>();
  const { packContext, practiceActivity, from, scenarioId, pickScenario } =
    (route.params as any) || {};
  /** Their own call, in their words. Those stay out of the name, which analytics gets. */
  const ownCall: OwnCallParam | undefined = (route.params as any)?.ownCall;
  /** Opened from a program day. The call there is fixed to the day's scenario. */
  const inProgram = !!packContext?.packId;

  const [scenarioData, setScenarioData] = useState<PhoneCallScenario[]>([]); // Placeholder for scenario data
  // State for the currently selected scenario, initialized with activity data if coming from a pack
  const [selectedScenario, setSelectedScenario] = useState<
    PhoneCallScenario | undefined
  >(() => {
    if (ownCall)
      return {
        id: OWN_CALL_ID,
        name: "Your own call",
        phoneCallData: { agentName: "Anna", agentDesignation: "", icon: "phone" },
      } as unknown as PhoneCallScenario;
    const ep = practiceActivity?.exposurePractice;
    if (ep?.type === ExposurePracticeType.PHONE_CALL_SIMULATION && ep.phoneCallData) {
      return {
        id: ep.id,
        name: ep.name,
        description: ep.description,
        difficulty: ep.difficulty,
        type: ExposurePracticeType.PHONE_CALL_SIMULATION,
        phoneCallData: ep.phoneCallData,
      } as PhoneCallScenario;
    }
    return undefined;
  });
  const [currentActivityId, setCurrentActivityId] = useState<string | null>(
    practiceActivity?.id || null,
  );
  const currentActivityIdRef = useRef<string | null>(
    practiceActivity?.id || null,
  );

  const setTrackedActivityId = (activityId: string | null) => {
    currentActivityIdRef.current = activityId;
    setCurrentActivityId(activityId);
  };

  // State for bottom sheet visibility
  const [isDone, setIsDone] = useState(false);
  const [reportActivityId, setReportActivityId] = useState<string | null>(null);
  const [reportDismissed, setReportDismissed] = useState(false);
  /** "How was the call?" is answered or skipped. */
  const [reflectionDone, setReflectionDone] = useState(false);
  const finishReflection = useCallback(() => setReflectionDone(true), []);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [noCalls, setNoCalls] = useState(false);
  /** Declined the AI-call disclosure — leave, but only once the sheet is gone. */
  const [consentDeclined, setConsentDeclined] = useState(false);
  const [walletRefreshKey, setWalletRefreshKey] = useState(0);
  const closeModal = () => setIsModalVisible(false);

  /**
   * IS A CALL ACTUALLY ON THE LINE?
   *
   * Not `currentActivityId` — that is already set on arrival when a pack hands
   * this screen a pre-created activity, so it says "live" before anybody has
   * pressed call. This flips on a start that really returned an id, and off in
   * `handleCallEnd`, which the widget fires from one shared cleanup for EVERY
   * termination (hang-up, limit, idle, crisis, technical).
   *
   * It gates the scenario picker, and that is not cosmetic: `CallingWidget` is
   * keyed on the scenario id, so picking a different one mid-call remounted the
   * widget and killed the call — after a credit had been spent on it.
   */
  const [callLive, setCallLive] = useState(false);

  /**
   * HAS THIS SCREEN EVER DIALLED?
   *
   * A pack starts its activity before this screen opens, and that start
   * reserves the call credit. Somebody who then leaves without dialling (back,
   * no headphones, declined consent) was shown "Save this practice?": Save
   * marked the day done with no call, Discard kept the credit. Until the first
   * dial, leaving is free and refunds the credit; after it, the save sheet
   * behaves as before. Unlike `callLive` this never flips back, so the gap
   * between a limit-reached hang-up and its acknowledgement stays guarded.
   */
  const [hasDialled, setHasDialled] = useState(false);
  const hasDialledRef = useRef(false);

  /**
   * PROGRAM CALLS: DID THIS CALL REALLY CONNECT?
   *
   * `hasDialled` flips when the activity starts, before the socket opens. A
   * program call that never connected must not offer "Save & Finish" on the
   * way out, because that ticks the day for a call that never happened. So in
   * a program the save sheet and the refund-on-leave wait for the socket.
   * Reset when the next call starts, set when it opens.
   */
  const [hasConnected, setHasConnected] = useState(false);
  const hasConnectedRef = useRef(false);

  /**
   * PROGRAM CALLS: IS THE PACK'S ACTIVITY USED UP?
   *
   * The pack starts one activity before this screen opens. Once a call on it
   * has ended (aborted, completed, or refused by the server) it is no longer
   * ONGOING, and every redial that reused its id was refused: "Call
   * unavailable", for good. After that, a redial starts a fresh activity for
   * the same scenario with the same packContext.
   */
  const [packActivitySpent, setPackActivitySpent] = useState(false);

  /** The save after a finished call failed. Shows a message with a retry. */
  const [saveFailed, setSaveFailed] = useState(false);
  const [isRetryingSave, setIsRetryingSave] = useState(false);
  const savingRef = useRef(false);
  /** They pressed Start while the last call was still being saved. */
  const [savingShown, setSavingShown] = useState(false);
  const isDoneRef = useRef(false);
  /** This call had a safety talk: nothing celebrates, asks or reports after it. */
  const quietRef = useRef(false);
  /** The last call stopped by itself: what the server says about it. */
  const [stopped, setStopped] = useState<StoppedState | null>(null);
  // A program day fixes the scenario, so nothing may open the picker there.
  const openScenarioPicker = () => {
    if (inProgram || ownCall || callLive) return;
    setIsModalVisible(true);
  };

  /**
   * BACK MUST CLOSE AN OPEN SHEET, NOT NAVIGATE PAST IT.
   *
   * A sheet is a native Modal. Navigating while one is on screen leaves it
   * presented over the screen you moved to — transparent, on top of
   * everything, swallowing every touch. The app looks fine and answers
   * nothing, which is exactly what somebody hit here: out of calls, sheet
   * opens, tap back because there is nothing else to do, dead app.
   *
   * The Sheet's own docs warn about this. The fix is the ordinary modal
   * contract: the first back press dismisses what is open, the second leaves.
   */
  const handleHeaderBack = () => {
    if (noCalls) {
      setNoCalls(false);
      return;
    }
    if (isModalVisible) {
      setIsModalVisible(false);
      return;
    }
    if (from === "MOOD_CHECK") {
      goHome();
    } else {
      navigation.goBack();
    }
  };

  const markActivityStart = useMarkActivityStart({
    contentType: PracticeActivityContentType.EXPOSURE_PRACTICE,
    contentId: selectedScenario?.id,
    contentTitle: selectedScenario?.name,
    // Once the pack's activity is used up, start fresh (see packActivitySpent).
    initialActivity: packActivitySpent ? undefined : practiceActivity,
    packContext:
      packActivitySpent && packContext
        ? { ...packContext, alreadyStarted: false }
        : packContext,
    currentActivityId,
    setActivityId: setTrackedActivityId,
    navigation,
    logTag: "PhoneCall",
    // Rethrow so handleCallStart below can tell a 402 NO_CREDITS apart from
    // any other start failure and show the right UI for each.
    rethrowErrors: true,
    // This screen answers a refused start itself (NoCallsSheet), so the
    // generic dialog must not also fire — see the flag's note.
    suppressErrorModal: true,
  });

  // A 402 means no call is left. The sheet says when the next one opens.
  const handleCallStart = async (): Promise<string | null> => {
    try {
      const startedId = await markActivityStart();
      // Only a start that produced an id is a call — a null here means the
      // widget never dialled, and the picker must stay available.
      setCallLive(startedId !== null);
      if (startedId !== null) {
          hasDialledRef.current = true;
        quietRef.current = false;
        setStopped(null);
        setHasDialled(true);
        hasConnectedRef.current = false;
        setHasConnected(false);
        // A fresh activity for the day: the program screen must track this
        // one for the block, or finishing it would not tick the day.
        if (
          inProgram &&
          packContext?.blockId &&
          startedId !== practiceActivity?.id
        ) {
          notifyPackBlockActivityReplaced(packContext.blockId, startedId);
        }
      }
      return startedId;
    } catch (error) {
      setCallLive(false);
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 402 &&
        error.response?.data?.errorCode === "NO_CREDITS"
      ) {
        setNoCalls(true);
        return null;
      }
      // The server refused this activity (it is no longer ONGOING, say).
      // Retrying the same id cannot work, so the next press starts fresh.
      if (
        inProgram &&
        axios.isAxiosError(error) &&
        error.response &&
        error.response.status >= 400 &&
        error.response.status < 500
      ) {
        setPackActivitySpent(true);
      }
      console.error("[PhoneCall] Failed to start activity", error);
      showErrorBottomSheet(
        "Try Later",
        "Something went wrong starting the call. Please try again.",
      );
      return null;
    }
  };

  /**
   * "NO CALLS" BEFORE "CONNECT HEADPHONES" (H1). Runs on the call button,
   * before the headphones gate: a fresh wallet read (3 s limit) and, only when
   * it is certain no call can start (precheckCallAllowance), the same
   * sheet the 402 opens. Starts nothing and spends nothing. Any error,
   * timeout or unknown answers false, and the call goes on as before, where
   * the 402 NO_CREDITS is still the source of truth.
   */
  /** Before a call: which charm comes along (friends game). */
  const [charmPick, setCharmPick] = useState<{ awake: FriendId[]; done: (id: FriendId | null | undefined) => void } | null>(null);
  const [charm, setCharm] = useState<FriendId | null>(null);

  const handleBeforeCallGate = async (): Promise<boolean> => {
    // The last call is still being saved. The done page would replace a new call, so none starts until then.
    if (savingRef.current) {
      setSavingShown(true);
      return true;
    }
    const wallet = await within(getWallet);
    const verdict = precheckCallAllowance({
      wallet,
      packId: packContext?.packId,
      role: useUserStore.getState().user?.role,
    });
    if (verdict === "no_calls") {
      setNoCalls(true);
      return true;
    }
    const friends = useFriendsStore.getState();
    const awake = friends.on ? (Object.keys(friends.met) as FriendId[]).filter((id) => isAwake(friends, id)) : [];
    if (!awake.length) return false;
    const chosen = await new Promise<FriendId | null | undefined>((done) => setCharmPick({ awake, done }));
    setCharmPick(null);
    if (chosen === undefined) return true;
    setCharm(chosen);
    track(ANALYTICS_EVENTS.CHARM_CHOSEN, { friend: chosen });
    return false;
  };

  const markActivityComplete = async (): Promise<boolean> => {
    const activityId = currentActivityIdRef.current || currentActivityId;
    if (!activityId) return false;
    const userId = user?.id; // Always use real ID from store if available

    if (!userId) return false;

    try {
      const completedActivity = await completePracticeActivity({
        id: activityId,
        userId,
        packId: packContext?.packId,
        moduleId: packContext?.moduleId,
        needsAnswer: true,
      });

      updateActivity(activityId, {
        ...completedActivity,
      });
      useUserStore.getState().fetchUser();

      setSaveFailed(false);
      // The line went early or nobody was heard: the server gave the call back,
      // so there is nothing to finish and the day is not ticked.
      if (completedActivity.callOutcome === "given_back" || completedActivity.status === "ABORTED") {
        setTrackedActivityId(null);
        if (inProgram) setPackActivitySpent(true);
        setWalletRefreshKey((k) => k + 1);
        if (!quietRef.current) setStopped("given_back");
        return true;
      }
      // Capture the id for the post-call report before we clear it below.
      if (!quietRef.current) setReportActivityId(activityId);
      // Clear the local activity ID state so starting another call creates a new one
      setTrackedActivityId(null);
      if (!quietRef.current) setIsDone(true);
      return true;
    } catch (error) {
      console.error("Failed to complete phone call activity", error);
      return false;
    }
  };

  const abortCurrentActivity = async (refundResources: boolean) => {
    const activityId = currentActivityIdRef.current || currentActivityId;
    if (!activityId) return;
    const userId = user?.id;

    if (!userId) {
      setTrackedActivityId(null);
      return;
    }

    try {
      const abortedActivity = await abortPracticeActivity({
        id: activityId,
        userId,
        packId: packContext?.packId,
        moduleId: packContext?.moduleId,
        refundResources,
      });
      updateActivity(activityId, {
        ...abortedActivity,
      });
    } catch (error) {
      console.error("Failed to abort phone call activity", error);
    } finally {
      useUserStore.getState().fetchUser();
      setTrackedActivityId(null);
      // A call with no sound is given back a moment after it ends.
      setWalletRefreshKey((k) => k + 1);
      setTimeout(() => setWalletRefreshKey((k) => k + 1), 2000);
    }
  };

  const handleCallEnd = async ({
    shouldComplete,
    reason,
    safetyTalk,
  }: {
    shouldComplete: boolean;
    reason: string | null;
    safetyTalk: boolean;
  }) => {
    // Every termination lands here, including the ones that return early below.
    // The line is down the moment this fires, so release the picker first.
    setCallLive(false);
    // They were heard, or the line was open and quiet: calls work.
    if (shouldComplete || reason === "idle_timeout") callWorked();

    // The helpline card is the only thing on screen now, so nothing waits for
    // an answer. The practice is saved in the background, with one more try.
    if (safetyTalk) {
      quietRef.current = true;
      if (!shouldComplete) {
        await abortCurrentActivity(reason === "technical_difficulty" || reason === null);
        if (inProgram) setPackActivitySpent(true);
        return;
      }
      if (await markActivityComplete()) return;
      await new Promise((resolve) => setTimeout(resolve, 3000));
      await markActivityComplete();
      return;
    }

    // Program drop: the activity stays as it is until the user picks
    // "Try again" or "Finish" (handleDroppedChoice).
    if (reason === "dropped") {
      return;
    }

    if (!currentActivityIdRef.current && !currentActivityId) return;

    if (shouldComplete) {
      void finishActivity();
      return;
    }

    const endedId = currentActivityIdRef.current || currentActivityId;
    const byItself = reason === "technical_difficulty" || reason === "idle_timeout";
    if (byItself) setStopped("checking");
    await abortCurrentActivity(
      reason === "technical_difficulty" || reason === null,
    );
    if (inProgram) setPackActivitySpent(true);
    if (!byItself || !endedId) return;
    const outcome = await getCallOutcome(endedId).catch((): CallOutcome => "pending");
    const next = reason === "technical_difficulty" ? afterOurFailure(outcome) : outcome;
    // Null: they closed the message, or are calling again.
    setStopped((now) => (now === "checking" ? next : now));
    if (outcome === "given_back") setWalletRefreshKey((k) => k + 1);
  };

  /** Program drop: the user's answer to "The call dropped." */
  const handleDroppedChoice = async (choice: "retry" | "finish") => {
    if (choice === "finish") {
      // Throwing keeps the message up with its buttons, so the user can
      // press Finish again (CallingWidget shows that the save failed).
      const didComplete = await markActivityComplete();
      if (!didComplete) {
        throw new Error("Failed to complete phone call activity");
      }
      return;
    }
    // Same rule as any other unfinished end with no server reason.
    await abortCurrentActivity(true);
    setPackActivitySpent(true);
  };

  // Never leave the user on an idle screen when the save fails: the
  // message below the call offers the retry.
  const finishActivity = async () => {
    savingRef.current = true;
    const didComplete = await markActivityComplete();
    savingRef.current = false;
    setSavingShown(false);
    if (!didComplete) setSaveFailed(true);
  };

  const retrySave = async () => {
    setIsRetryingSave(true);
    try {
      await finishActivity();
    } finally {
      setIsRetryingSave(false);
    }
  };

  useEffect(() => {
    if (ownCall) return;
    const fetchScenarios = async () => {
      try {
        const data = await getPhoneCallScenarios();
 
        setScenarioData(data);
        if (data.length > 0 && !selectedScenario) {
          setSelectedScenario(data[0]);
        }
      } catch (error) {
        if (axios.isAxiosError(error) && error.response) {
          showErrorBottomSheet(
            "Try Later",
            error.response.data.error ||
              "An error occurred while fetching call scenarios.",
          );
        }
      }
    };
    fetchScenarios();
  }, []);

  // Opened for one situation (Home's Weekly Call). This screen can still be
  // mounted from an earlier visit, so it follows the params, never mid-call.
  useEffect(() => {
    if (inProgram || callLive || !scenarioId) return;
    const wanted = scenarioData.find((s) => s.id === scenarioId);
    if (wanted) setSelectedScenario(wanted);
    if (pickScenario && scenarioData.length > 0) setIsModalVisible(true);
    // Not on callLive: the end of a call must not change what was picked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, pickScenario, scenarioData, inProgram]);

  // Leaving before the first dial: hand back the credit the pack reserved and
  // let the navigation through (see hasDialled). Read via refs because the
  // listener outlives the render that registered it.
  isDoneRef.current = isDone;
  const abortRef = useRef(abortCurrentActivity);
  abortRef.current = abortCurrentActivity;
  useEffect(() => {
    return navigation.addListener("beforeRemove", () => {
      if (
        // A program call that never connected is not a call (hasConnected).
        (packContext?.packId ? hasConnectedRef.current : hasDialledRef.current) ||
        isDoneRef.current ||
        quietRef.current ||
        !currentActivityIdRef.current
      ) {
        return;
      }
      void abortRef.current(true);
    });
  }, [navigation, packContext?.packId]);

  // --- Confirm-on-exit: prompt to save/discard if leaving mid-practice ---
  // During a live call, "Save & Finish" completes directly (which flips isDone
  // and unmounts CallingWidget, ending the call) — we deliberately do NOT open
  // the vitals modal over a live call. Discard navigates away (no refund).
  // Only once a call has been dialled: before that there is nothing to save.
  const { exitSheet } = useConfirmOnExit({
    navigation,
    activityId: (inProgram ? hasConnected : hasDialled)
      ? currentActivityId
      : null,
    isCompleted: () => isDoneRef.current || quietRef.current,
    onSave: () => {
      void finishActivity();
    },
    // A call has its own rule: it counts once the other person was heard.
    saves: "always",
    accentColor,
    family: "Exposure",
    from,
    packContext,
    onDiscarded: from === "HOME" ? goHomeSoon : undefined,
  });

  // Home opens this screen inside the Explore tab, so going back would end in
  // Explore. Every way back (header, "Go Back", Android) takes them home.
  // After the hook above, which may keep them here.
  useEffect(() => {
    if (from !== "HOME") return;
    return navigation.addListener("beforeRemove", (e) => {
      const type = e.data.action.type;
      if (e.defaultPrevented || (type !== "GO_BACK" && type !== "POP")) return;
      // Asked again after every listener has run: the leave box may still stop it.
      setTimeout(() => {
        if (!e.defaultPrevented) goHome();
      }, 0);
    });
  }, [navigation, from]);

  if (isDone) {
    if (reportActivityId && !reportDismissed) {
      return (
        <PhoneCallReport
          practiceActivityId={reportActivityId}
          onContinue={() => setReportDismissed(true)}
        />
      );
    }
    if (ownCall) {
      return (
        <RealOne
          ownCall={ownCall}
          onAgain={() => {
            setIsDone(false);
            setReportActivityId(null);
            setReportDismissed(false);
            hasDialledRef.current = false;
            setHasDialled(false);
          }}
        />
      );
    }
    // A program day has its own ending, so it asks nothing here.
    if (reportActivityId && !inProgram && !reflectionDone) {
      return (
        <CallReflection
          practiceActivityId={reportActivityId}
          practiceId={selectedScenario?.id}
          pageColor={accentColor}
          onContinue={finishReflection}
        />
      );
    }
    return (
      <DonePractice
        activityId={currentActivityId ?? undefined}
        contentType={PracticeActivityContentType.EXPOSURE_PRACTICE}
        practiceName="AI conversation"
        inProgram={inProgram}
        accentColor={accentColor}
        onAccentColor={onAccentColor}
        onDone={
          packContext
            ? () => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate("PackModule", {
                    packId: packContext.packId,
                    moduleId: packContext.moduleId,
                    initialBlockIndex: packContext.blockIndex,
                  });
                }
              }
            : undefined
        }
        from={from}
      />
    );
  }

  return (
    <>
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background.canvas },
        ]}
      >
        {/* The calling screen draws its own header, so it reaches the top edge.
            The bottom is padded here. navBarInset is 0 on iOS. */}
        <View style={[styles.mainContent, { paddingBottom: navBarInset + Math.max(insets.bottom, spacing.md) }]}>
          <CallingWidget
            // Keyed so a scenario change resets the widget cleanly. That makes
            // the picker DESTRUCTIVE mid-call — remounting hangs up a call the
            // user has already paid a credit for — which is why the widget only
            // offers it before a call, and `openScenarioPicker` refuses while
            // `callLive`. Do not un-gate it.
            key={selectedScenario?.id}
            userId={user?.id || ""}
            websocketUrl={WS_BASE_URL || ""}
            scenarioId={selectedScenario?.id}
            agentName={selectedScenario?.phoneCallData?.agentName}
            agentDesignation={selectedScenario?.phoneCallData?.agentDesignation}
            situation={ownCall?.text ?? selectedScenario?.name ?? (inProgram ? undefined : "Choose a situation")}
            onPickSituation={inProgram || ownCall ? undefined : openScenarioPicker}
            onBack={handleHeaderBack}
            topRight={<WalletChip refreshKey={walletRefreshKey} packId={packContext?.packId} />}
            notice={
              saveFailed || savingShown
                ? {
                    text: isRetryingSave || savingShown ? "Saving..." : "We could not save this call.",
                    action: isRetryingSave || savingShown
                      ? undefined
                      : { label: "Try again", onPress: () => void retrySave() },
                  }
                : null
            }
            ringtoneAsset={RINGING_SOUND_FILE}
            charm={charm ? <CharmArt friend={FRIENDS[charm]} size={36} ground={colors.background.canvas} asleep={false} /> : null}
            onCallStart={handleCallStart}
            onBeforeCallGate={handleBeforeCallGate}
            onCallEnd={handleCallEnd}
            inProgram={inProgram}
            onCallConnected={() => {
              hasConnectedRef.current = true;
              setHasConnected(true);
            }}
            onDroppedChoice={handleDroppedChoice}
            onSafetyTalkClosed={handleHeaderBack}
            stopped={stopped}
            onStoppedClosed={() => setStopped(null)}
            onPractiseInstead={() => void runIntent("EXPLORE_JUMP_IN", navigation)}
          />
        </View>

      </View>

      {charmPick ? <CharmPick awake={charmPick.awake} onDone={charmPick.done} /> : null}

      <Sheet visible={isModalVisible && !inProgram} onClose={closeModal}>
        <View style={styles.modalTitleContainer}>
          <Text variant="h2" center>
            Situations
          </Text>
          <Text variant="bodySm" color="secondary" center>
            Pick one to practise
          </Text>
        </View>

        <View style={styles.scenarioList}>
              {scenarioData.map((scenario, index) => {
                const isSelected = selectedScenario?.id === scenario.id;
                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.scenarioCard,
                      {
                        backgroundColor: isSelected
                          ? colors.accentTint.purple
                          : colors.surface.nestedCard,
                        borderColor: isSelected
                          ? accentColor
                          : colors.border.hairline,
                      },
                    ]}
                    onPress={() => {
                      setSelectedScenario(scenario);
                      closeModal();
                    }}
                  >
                    <View
                      style={[
                        styles.scenarioIconContainer,
                        { backgroundColor: colors.surface.controlOnPage },
                      ]}
                    >
                      <FA5Icon
                        solid
                        name={scenario.phoneCallData?.icon || "robot"}
                        size={24}
                        color={accentFg}
                      />
                    </View>
                    <View style={styles.scenarioDescContainer}>
                      <Text variant="title" color="primary">
                        {scenario.name}
                      </Text>
                      <Text
                        variant="bodySm"
                        color="secondary"
                        style={styles.scenarioDetailText}
                      >
                        {scenario.description}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
        </View>
      </Sheet>

      <AICallConsentModal
        visible={
          consentHydrated &&
          !aiConsented &&
          !user?.aiCallConsentAt &&
          !consentDeclined
        }
        onAcknowledge={handleAiCallConsentAcknowledge}
        onDecline={handleAiCallConsentDecline}
        onDismissed={() => {
          if (consentDeclined && navigation.canGoBack()) navigation.goBack();
        }}
      />

      <NoCallsSheet visible={noCalls} onClose={() => setNoCalls(false)} packId={packContext?.packId} />

      {exitSheet}
    </>
  );
};

export default PhoneCall;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mainContent: {
    flex: 1,
    position: "relative",
  },
  // Scenario picker sheet (dark canvas)
  modalTitleContainer: {
    gap: spacing.md,
    alignItems: "center",
  },
  scenarioList: {
    gap: spacing.lg,
    marginTop: spacing.xl,
  },
  scenarioCard: {
    width: "100%",
    borderRadius: radius.chip,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    borderWidth: 1,
  },
  scenarioIconContainer: {
    height: 44,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },
  scenarioDescContainer: {
    gap: spacing.xs,
    flexShrink: 1,
  },
  scenarioDetailText: {
    marginTop: spacing.xxs,
  },
});
