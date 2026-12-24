// FORCE REFRESH BUNDLER - SYSTEM SYNC 1
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import * as FileSystem from "expo-file-system";
import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet, TextInput } from "react-native";
import {
  getCognitivePracticeById,
  getEasierExposureVariant,
  getExposurePracticeById,
} from "../../../../../api/dailyPractice";
import {
  ExposurePractice,
  RealLifeChallengeData,
} from "../../../../../api/dailyPractice/types";
import {
  completePracticeActivity,
} from "../../../../../api/practiceActivities";
import { PracticeActivityContentType } from "../../../../../api/practiceActivities/types";
import { deriveActivityContent } from "../../../../../util/practice/activityContent";
import { skipsReflection } from "../../../../../util/practice/challengeReflection";
import { ExploreStackParamList } from "../../../../../navigators/stacks/ExploreStack/types";
import { useActivityStore } from "../../../../../stores/activity";
import { useUserStore } from "../../../../../stores/user";
import {
  Page,
  Surface,
  Text,
  Button,
  useTheme,
  spacing,
  radius,
  fonts,
  space,
} from "../../../../../design-system";
import { DayFrame } from "../../../../../components/Pack/DayFrame";
import { ZONE_TEXT_X } from "../../../../../components/Pack/zoneSheet";
import type { PipOnEdgeHandle } from "../../../../../components/Pip/PipOnEdge";
import { useMarkActivityStart } from "../../../../../hooks/useMarkActivityStart";
import { useConfirmOnExit } from "../../../../../hooks/useConfirmOnExit";
import DonePractice from "../../components/DonePractice";
import { SimpleMarkdown } from "../../../../../components/Pack/SimpleMarkdown";
import { sentencesOnOwnLines } from "../../../../../util/packs/sentencesOnOwnLines";
import IRLConfirmationModal from "../../../../../components/IRLConfirmationModal";
import { recordGrowthPointDecline } from "../../../../../api/growthPoints";
import SmartRecorder from "../ReadingPractice/StoryPractice/components/SmartRecorder";

enum ChallengeStep {
  INSTRUCTION = 0,
  REFLECTION = 1,
  SUMMARY = 2,
}

import { PracticeActivity } from "../../../../../api/practiceActivities/types";
import { PackContext } from "../../../../../utils/packActivityNavigation";
import { goHome } from "../../../../../util/functions/navigation";
import { isOutOfEnergy } from "../../../../../util/functions/energy";

type RealLifeChallengeParams = {
  id?: string;
  practiceActivity?: PracticeActivity;
  packContext?: PackContext;
};

const RealLifeChallenge = () => {
  const navigation = useNavigation();
  const route =
    useRoute<RouteProp<ExploreStackParamList, "RealLifeChallenge">>();
  const params = route.params as RealLifeChallengeParams & { from?: string };
  const { practiceActivity, packContext, from } = params || {};
  const { user } = useUserStore();
  const { updateActivity } = useActivityStore();
  const { colors } = useTheme();
  const [currentActivityId, setCurrentActivityId] = useState<string | null>(
    practiceActivity?.id || null,
  );

  // Extract data based on where it's stored (Cognitive or Exposure)
  const [practiceActivityState, setPracticeActivityState] = useState<PracticeActivity | undefined>(practiceActivity);
  const [isFetching, setIsFetching] = useState(false);

  const challengeData: RealLifeChallengeData | undefined =
    practiceActivityState?.cognitivePractice?.realLifeChallengeData ||
    practiceActivityState?.exposurePractice?.realLifeChallengeData;

  // Auto-fetch activity if only ID is provided (from recommendations)
  useEffect(() => {
    const fetchPractice = async () => {
      const id = (route.params as any)?.id;
      if (!practiceActivityState && id) {
        setIsFetching(true);
        try {
          // Attempt to fetch as cognitive practice first
          const cp = await getCognitivePracticeById(id).catch(() => null);
          if (cp) {
            setPracticeActivityState({
              id: undefined,
              contentType: PracticeActivityContentType.COGNITIVE_PRACTICE,
              cognitivePractice: cp,
            } as any);
          } else {
            // Attempt to fetch as exposure practice
            const ep = await getExposurePracticeById(id);
            if (ep) {
              setPracticeActivityState({
                id: undefined,
                contentType: PracticeActivityContentType.EXPOSURE_PRACTICE,
                exposurePractice: ep,
              } as any);
            }
          }
        } catch (err) {
          console.error("Failed to fetch practice for challenge screen", err);
        } finally {
          setIsFetching(false);
        }
      }
    };
    fetchPractice();
  }, [route.params]);

  // Always start with Instructions for Real Life Challenges
  const initialStep = ChallengeStep.INSTRUCTION;

  /**
   * "checking" — asking the backend whether a gentler rung exists, before
   * offering one; "available" — it does, and `easierVariant` holds it;
   * "none" — this is already the gentlest of its kind, so the offer is a
   * plain statement rather than a button.
   *
   * THE CHECK RUNS UP FRONT, NOT ON TAP. It used to be the tap that asked —
   * so "Try something easier" sat on screen, looking like a real option, for
   * every challenge including the ones already at the bottom of their
   * ladder, and only admitted there was nothing to offer after the user
   * pressed it. Asking first and rendering the honest button is what "not a
   * button that would do nothing" actually requires.
   */
  const [easierState, setEasierState] = useState<
    "checking" | "available" | "none"
  >("checking");
  const [easierVariant, setEasierVariant] = useState<ExposurePractice | null>(
    null,
  );

  const easierSourceId = practiceActivityState?.exposurePractice?.id;

  useEffect(() => {
    if (!easierSourceId) {
      setEasierState("none");
      return;
    }

    let cancelled = false;
    setEasierState("checking");
    setEasierVariant(null);

    getEasierExposureVariant(easierSourceId).then((easier) => {
      if (cancelled) return;
      if (easier) {
        setEasierVariant(easier);
        setEasierState("available");
      } else {
        // Already the gentlest rung, or the only easier options are locked
        // behind a pack. Either way there is nothing to offer.
        setEasierState("none");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [easierSourceId]);

  const handleTryEasier = () => {
    if (!easierSourceId || !easierVariant) return;

    // RECORD THAT THE HARDER ONE WAS PASSED OVER — as an APPROACH.
    //
    // This flow already worked; it just left no trace, so taking the gentler
    // rung looked identical to never being offered anything. It is the exact
    // opposite of backing away: graded exposure is the treatment, and someone
    // who steps down a rung and does it has approached, not avoided. No reason
    // is sent because none was asked — we only ask why if the smaller one is
    // turned down too.
    void recordGrowthPointDecline({
      contentType: PracticeActivityContentType.EXPOSURE_PRACTICE,
      contentId: easierSourceId,
      easierOffered: true,
      easierAccepted: true,
    });

    // Swap in place rather than pushing a new screen: the user asked for THIS
    // challenge to be gentler, so landing them back on a briefing for the same
    // step — with the easier challenge in it — keeps their place in the flow.
    // Already fetched above, so the swap is instant — no loading state to show.
    setPracticeActivityState({
      id: undefined,
      contentType: PracticeActivityContentType.EXPOSURE_PRACTICE,
      exposurePractice: easierVariant,
    } as any);
    setCurrentActivityId(null);
    setRecorded(false);
    setCurrentStep(ChallengeStep.INSTRUCTION);
  };

  const [currentStep, setCurrentStep] = useState<ChallengeStep>(initialStep);

  // Opened from a program day (the day hands over its pack): the program look.
  // An orange zone with the title and Pip on the sheet's edge, the text in the
  // sheet (DayFrame, the frame of the day's own steps). Anywhere else the
  // screen keeps the look it always had.
  const inProgram = !!packContext?.packId;
  /** Pip in the zone, once he has come up. */
  const zonePip = useRef<PipOnEdgeHandle | null>(null);
  /** The step is being saved and Pip nods: the button waits, a second tap does nothing. */
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
  const [reflectionText, setReflectionText] = useState("");
  const [showIRLModal, setShowIRLModal] = useState(false);

  // The recording of a drill that records (day 5 of Interview Ready). It stays
  // on the phone and is deleted the moment the user leaves the step: on Done,
  // on discard, on going back, and on leaving the screen. Never uploaded.
  const [recordingUri, setRecordingUri] = useState<string | undefined>();
  const recordingUriRef = useRef<string | undefined>(undefined);
  /** They recorded and moved on. The file is gone by then, the work is not. */
  const [recorded, setRecorded] = useState(false);
  const keepRecording = (uri?: string) => {
    recordingUriRef.current = uri;
    setRecordingUri(uri);
  };
  const deleteRecordingFile = () => {
    const uri = recordingUriRef.current;
    keepRecording(undefined);
    if (uri) void FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  };
  useEffect(() => deleteRecordingFile, []);

  // One derivation, shared by the id, the type and the title — see
  // util/practice/activityContent.ts for what went wrong when these were three
  // separate inline reads of the route param. Always the LIVE activity.
  const { contentId: rlcContentId, contentType: rlcContentType, title } =
    deriveActivityContent(practiceActivityState);

  const markActivityStart = useMarkActivityStart({
    contentType: rlcContentType,
    contentId: rlcContentId,
    // Also the live state, for the same reason — and this one bites hardest on
    // the swap. handleTryEasier sets the new state with `id: undefined` and
    // clears currentActivityId, so useMarkActivityStart falls back to
    // `initialActivity?.id`. Pointing that at the route param handed it the
    // ORIGINAL activity's id, so the eased attempt was recorded against the
    // harder challenge. Reading live state yields undefined here, which is
    // what makes it create a fresh activity for the easier one.
    initialActivity: practiceActivityState,
    packContext,
    currentActivityId,
    setActivityId: setCurrentActivityId,
    navigation,
    logTag: "RealLifeChallenge",
    // RealLifeChallenge historically does not emit ACTIVITY_STARTED analytics.
    trackStart: false,
    rethrowErrors: true,
  });

  // Auto-start activity on mount if not already started
  useEffect(() => {
    if (!packContext?.alreadyStarted && currentStep === ChallengeStep.INSTRUCTION && !isFetching && challengeData) {
      markActivityStart().catch((error) => {
        // Refused, so nothing done here could be saved. The energy sheet says why.
        if (isOutOfEnergy(error)) navigation.goBack();
      });
    }
  }, [isFetching, challengeData]);

  // --- Confirm-on-exit: prompt to save/discard if leaving mid-practice ---
  // Save opens the existing vitals modal (the normal completion path). RLC has
  // no family landing, so Discard returns to the Explore landing.
  const { exitSheet } = useConfirmOnExit({
    navigation,
    activityId: currentActivityId,
    // On the briefing with nothing recorded there is nothing to save, so Back
    // leaves without asking. Save & Finish there would mark an unread step done.
    isCompleted:
      currentStep === ChallengeStep.SUMMARY ||
      (currentStep === ChallengeStep.INSTRUCTION && !recordingUri),
    onSave: () => void finishActivity(),
    work: { name: "recording", done: recorded || !!recordingUri || !!reflectionText.trim() },
    family: "Explore",
    from,
    packContext,
  });

  if (!challengeData) {
    return (
      <Page
        title="Real Life Challenge"
        onBack={() => navigation.goBack()}
        footer={<Button label="Go back" onPress={() => navigation.goBack()} />}
      >
        <Surface level="default" rounded="card" padded={spacing.xl}>
          <Text variant="body" color="secondary">
            Error: Missing challenge data.
          </Text>
        </Surface>
        {exitSheet}
      </Page>
    );
  }

  const recordingConfig =
    "recording" in challengeData ? challengeData.recording : undefined;

  // Derive completion prompt based on data type
  const completionPrompt =
    "completionCriteria" in challengeData
      ? challengeData.completionCriteria
      : "Reflect on your experience and how it made you feel.";

  // A program day that asks nothing after this step sets the question to an
  // empty string. Then there is no reflection page: see skipsReflection.
  const noReflection = skipsReflection(
    packContext?.packId,
    "completionCriteria" in challengeData
      ? challengeData.completionCriteria
      : undefined,
  );

  // A day with no question after this step logs nothing, so "Log my experience"
  // promised a box that never came (founder, 2026-10-30). Each of these days
  // sets one task, and tapping this says it is done, so "Next" was wrong too.
  const instructionsCta = noReflection ? "Done" : "Log my experience";

  // --- Handlers ---

  const markActivityComplete = async () => {
    if (!currentActivityId) return;
    try {
      // If we are in a pack, we rely on the backend handling the "pack-session" logic or similar
      // inside completePracticeActivity if needed, but usually completePracticeActivity just needs ID and UserID.
      const userId = user?.id; // Always use real ID if available
      if (!userId) {
        console.error("Missing userId for activity completion");
        return;
      }

      const completedActivity = await completePracticeActivity({
        id: currentActivityId,
        userId: userId,
        packId: packContext?.packId,
        moduleId: packContext?.moduleId,
        // Saved with the completed step. Empty text is not sent.
        completionNotes: reflectionText,
      });

      updateActivity(currentActivityId, {
        ...completedActivity,
      });
      useUserStore.getState().fetchUser();
    } catch (err) {
      console.error("Failed to complete activity", err);
    }
  };

  const handleInstructionsComplete = () => {
    // The day asks no question after this step, so the step is done here.
    if (noReflection) {
      deleteRecordingFile();
      void (inProgram ? finishInProgram() : finishActivity());
      return;
    }
    // Someone who just recorded the answer in the app has already done it, so
    // the "have you tried this in real life" question has nothing to ask.
    if (recordingConfig && recordingUri) {
      setRecorded(true);
      deleteRecordingFile();
      setCurrentStep(ChallengeStep.REFLECTION);
      return;
    }
    // In a program the day already says what to do and when, so the "have you
    // tried this yet?" sheet only stands between the person and the box.
    // Explore keeps the sheet.
    if (packContext?.packId) {
      setCurrentStep(ChallengeStep.REFLECTION);
      return;
    }
    setShowIRLModal(true);
  };

  const handleIRLConfirm = () => {
    setShowIRLModal(false);
    setCurrentStep(ChallengeStep.REFLECTION);
  };

  /**
   * `reflectionText` is sent with the completion call (`completionNotes`) and
   * stored on the person's own activity row (`practice_activities.
   * completion_notes`). The box is still optional: the button never waits for
   * it, and empty text is simply not sent.
   */
  const handleReflectionComplete = async () => {
    void (inProgram ? finishInProgram() : finishActivity());
  };

  const finishActivity = async () => {
    await markActivityComplete();
    setCurrentStep(ChallengeStep.SUMMARY);
  };

  /**
   * The end of the step in the program look: the step is saved, Pip nods once
   * (his own acknowledgement: listening face, one nod, warm face), and the
   * person is back on the day's practice card, which now says "Completed".
   * There is no "Step done" page between: the card says it. Nothing is
   * rewarded and nothing is counted.
   * The nod never holds the save back and the save never cuts the nod.
   */
  const finishInProgram = async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    await Promise.all([
      markActivityComplete(),
      zonePip.current?.react().catch(() => {}),
    ]);
    handleDone();
  };

  const handleDone = () => {
    // If pack context exists
    if (packContext && practiceActivity) {
      if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        // Fallback if we can't pop (shouldn't happen in normal flow but good safety)
        // @ts-expect-error — PackModule param list isn't propagated to this screen's nav prop
        navigation.navigate("PackModule", {
          packId: packContext.packId,
          moduleId: packContext.moduleId,
          initialBlockIndex: packContext.blockIndex,
        });
      }
    } else {
      navigation.goBack();
    }
  };

  const handleBack = () => {
    if (from === "MOOD_CHECK") {
      goHome();
    } else if (currentStep === ChallengeStep.INSTRUCTION) {
      deleteRecordingFile();
      navigation.goBack();
    } else {
      setCurrentStep(currentStep - 1);
    }
  };

  // --- Render Steps ---

  const renderSummaryScreen = () => (
    <DonePractice
      practiceName={packContext?.packId ? "practice" : "real-life challenge"}
      activityId={currentActivityId ?? undefined}
      contentType={
        practiceActivityState?.cognitivePractice
          ? PracticeActivityContentType.COGNITIVE_PRACTICE
          : PracticeActivityContentType.EXPOSURE_PRACTICE
      }
      onDone={packContext ? handleDone : undefined}
      from={from as any}
    />
  );

  if (currentStep === ChallengeStep.SUMMARY) {
    return renderSummaryScreen();
  }

  // The program look (see `inProgram`): both steps sit in the day's frame.
  // Same words, same buttons, same handlers as the plain look below.
  if (inProgram) {
    const onInstruction = currentStep === ChallengeStep.INSTRUCTION;
    return (
      <DayFrame
        zone="medium"
        compact
        headerText={false}
        title={title}
        meta=""
        zoneTitle={title}
        pip="small"
        pipFace="listening"
        onPipUp={(pip) => {
          zonePip.current = pip;
        }}
        onBack={handleBack}
        contentKey="practice"
        scrollResetKey={currentStep}
        dock={
          <Button
            label={onInstruction ? instructionsCta : "Save and finish"}
            loading={leaving}
            onPress={
              onInstruction ? handleInstructionsComplete : handleReflectionComplete
            }
          />
        }
        overlays={exitSheet}
      >
        <View style={styles.sheetText}>
          {/* One step on these days, so "Step 1" promised a second. The chip
              owns the gap under it. */}
          {noReflection ? null : (
            <View
              style={[
                styles.stepChip,
                styles.sheetChip,
                { backgroundColor: colors.action.primaryTint },
              ]}
            >
              <Text variant="eyebrow" color="link">
                {onInstruction ? "STEP 1" : "STEP 2"}
              </Text>
            </View>
          )}

          {onInstruction ? (
            <>
              {/* The sheet is the card: no card around the instructions. */}
              <SimpleMarkdown
                content={sentencesOnOwnLines(challengeData.instructions)}
                variant="instruction"
                readingSize={16}
                textColor={colors.text.primary}
              />

              {/* The recorder owns the gap above it. */}
              {recordingConfig ? (
                <View style={[styles.recorderBlock, styles.sheetBlock]}>
                  <Text variant="body" color="primary" center>
                    You have up to {recordingConfig.maxSeconds} seconds.
                  </Text>
                  <SmartRecorder
                    prevRecordingUri={recordingUri}
                    onRecorded={keepRecording}
                    onDiscard={deleteRecordingFile}
                    onSubmit={handleInstructionsComplete}
                    confirmShortAudio={false}
                    hideSeparator
                    maxSeconds={recordingConfig.maxSeconds}
                  />
                  <Text variant="bodySm" color="tertiary" center>
                    This recording stays on your phone.
                  </Text>
                  <Text variant="bodySm" color="tertiary" center>
                    Prefer not to record? Say your answer out loud, then tap {instructionsCta}.
                  </Text>
                </View>
              ) : null}

              {/* The day's own reassurance, in a soft orange tint: a different
                  voice from the steps. It owns the gap above it, and a day
                  with no such line shows nothing here. */}
              {challengeData.encouragement?.trim() ? (
                <View
                  style={[
                    styles.note,
                    { backgroundColor: colors.action.primaryTint },
                  ]}
                >
                  <Text style={[styles.noteText, { color: colors.text.primary }]}>
                    {challengeData.encouragement}
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <>
              {/* The day's question is the heading of this page. */}
              <Text style={[styles.question, { color: colors.text.primary }]}>
                {completionPrompt}
              </Text>
              {/* Said out loud: a lone text box above a button reads as
                  required whether it is or not. */}
              <Text variant="bodySm" color="secondary" style={styles.optional}>
                Optional. What you write is saved with this step.
              </Text>
              <View
                style={[
                  styles.field,
                  {
                    backgroundColor: colors.input.bg,
                    borderColor: colors.input.border,
                  },
                ]}
              >
                <TextInput
                  value={reflectionText}
                  onChangeText={setReflectionText}
                  placeholder={challengeData.completionPlaceholder || "How did it go?"}
                  placeholderTextColor={colors.input.placeholder}
                  multiline
                  maxLength={5000}
                  textAlignVertical="top"
                  style={[styles.fieldInput, { color: colors.text.primary }]}
                />
              </View>
            </>
          )}
        </View>
      </DayFrame>
    );
  }

  // Step 1 — the challenge briefing.
  if (currentStep === ChallengeStep.INSTRUCTION) {
    return (
      <>
        <Page
          title={title}
          onBack={handleBack}
          footer={
            <Button
              label={instructionsCta}
              onPress={handleInstructionsComplete}
            />
          }
        >
          {/* One step on these days, so "Step 1" promised a second. */}
          {noReflection ? null : (
            <View style={styles.stepBadge}>
              <View
                style={[
                  styles.stepChip,
                  { backgroundColor: colors.action.primaryTint },
                ]}
              >
                <Text variant="eyebrow" color="link">
                  STEP 1
                </Text>
              </View>
            </View>
          )}

          {/* Instructions card — the legacy markdown renders on a light reading
           *  sheet so the pack-authored copy stays legible on the dark canvas. */}
          <Surface level="default" rounded="card" padded={spacing.xl}>
            <SimpleMarkdown
              content={sentencesOnOwnLines(challengeData.instructions)}
              variant="instruction"
              textColor={colors.text.secondary}
            />
          </Surface>

          {recordingConfig ? (
            <View style={styles.recorderBlock}>
              <Text variant="body" color="primary" center>
                You have up to {recordingConfig.maxSeconds} seconds.
              </Text>
              <SmartRecorder
                prevRecordingUri={recordingUri}
                onRecorded={keepRecording}
                onDiscard={deleteRecordingFile}
                onSubmit={handleInstructionsComplete}
                confirmShortAudio={false}
                hideSeparator
                maxSeconds={recordingConfig.maxSeconds}
              />
              <Text variant="bodySm" color="tertiary" center>
                This recording stays on your phone.
              </Text>
              <Text variant="bodySm" color="tertiary" center>
                Prefer not to record? Say your answer out loud, then tap {instructionsCta}.
              </Text>
            </View>
          ) : null}

          {/* The encouragement line — a soft orange-tint island. No "PRO TIP"
              label: the line is the day's own words, not a tip from us. */}
          <Surface
            level="default"
            rounded="card"
            padded={spacing.xl}
            style={{ backgroundColor: colors.action.primaryTint }}
          >
            <Text variant="body" color="secondary" style={styles.tipText}>
              {challengeData.encouragement}
            </Text>
          </Surface>

          {/*
            GO AT YOUR OWN PACE.

            The Stuttering Foundation's warning is that facing a feared
            situation and FAILING repeatedly makes the fear worse, not better —
            the remedy is starting smaller. Until now the app had no smaller: it
            offered the same challenge again the next day, and not one of the
            103 exposure activities said anywhere that stepping down was allowed.

            Shown BEFORE the user attempts the challenge, not after a skip —
            someone deciding whether to attempt this at all should see the
            gentler option up front, rather than getting it only as a
            consolation prize once they've already failed.

            ONLY WHEN THERE IS SOMEWHERE TO GO. The row used to render
            unconditionally and let the tap find out whether a gentler rung
            existed — so on the already-gentlest rung this text and a working
            button always appeared, and only after tapping did it fall back to
            "This is already the gentlest challenge of its kind", a line that
            answers a question nobody asked if it's the first thing shown.
            Gating the whole row on `easierState === "available"` means it
            only ever appears when there is a real offer behind it.

            EXPOSURE-SOURCED ONLY. This screen is shared with COGNITIVE
            REAL_LIFE_CHALLENGE activities (e.g. "5-4-3-2-1 Grounding") — see
            `challengeData`'s OR above and `navigateToCognitive` in
            packActivityNavigation.ts, which routes that type here too. A
            grounding or breathing technique has no graded ladder to step down;
            `getEasierExposureVariant` only exists for the exposure hierarchy,
            so the check on a cognitive-sourced activity has no `sourceId` and
            `easierState` stays "none" — same as the exposure hierarchy's own
            gentlest rung, and correctly silent either way.
          */}
          {/* Not in a program: the swap replaces the day's own step with a
              different challenge, which takes the person off the program and
              leaves the step unrecorded. */}
          {easierState === "available" && !packContext?.packId ? (
            <View style={styles.pacingRow}>
              <Text variant="bodySm" color="tertiary" center>
                Go at your own pace. Starting smaller is a real choice, not a
                step backwards.
              </Text>
              {/* Already fetched by the check above, so this is an instant
                  swap — nothing to load once the button is visible at all. */}
              <Button
                label="Try something easier"
                variant="secondary"
                onPress={handleTryEasier}
              />
            </View>
          ) : null}
        </Page>

        <IRLConfirmationModal
          visible={showIRLModal}
          onClose={() => setShowIRLModal(false)}
          onConfirm={handleIRLConfirm}
        />

        {exitSheet}
      </>
    );
  }

  /*
   * Step 2 — reflection.
   *
   * THE BUTTON HAS NO `disabled` GATE. It used to carry
   * `disabled={!reflectionText.trim()}`, so somebody who had just done the
   * hardest thing in their week could not finish until they wrote a paragraph
   * about it.
   *
   * That was survivable when real acts were rare. They are now the spine of
   * every program and the close of all nine, so Interview Ready demanded nine
   * forced paragraphs in fourteen days, and the last one landed immediately
   * before the goal report, which asks about three goals. Two compulsory
   * writing tasks, back to back, at the end of a two-week program, for people
   * whose presenting problem is avoidance.
   *
   * The text is now saved with the step when there is any. See the note on
   * `handleReflectionComplete`.
   */
  return (
    <>
      <Page
        title={title}
        description={completionPrompt}
        onBack={handleBack}
        keyboardAvoiding
        footer={
          <Button
            label={packContext?.packId ? "Save and finish" : "Complete challenge"}
            onPress={handleReflectionComplete}
          />
        }
      >
        <View style={styles.reflectionHeader}>
          <View
            style={[
              styles.stepChip,
              { backgroundColor: colors.action.primaryTint },
            ]}
          >
            <Text variant="eyebrow" color="link">
              STEP 2
            </Text>
          </View>
          <Text variant="h2" color="primary">
            Reflection
          </Text>
          {/* Said out loud. Removing the gate is not enough on its own: a lone
              text box above a button reads as required whether it is or not. */}
          <Text variant="bodySm" color="secondary">
            Optional. What you write is saved with this step.
          </Text>
        </View>

        <Surface
          level="default"
          rounded="input"
          style={[styles.textAreaSurface, { borderColor: colors.input.border }]}
        >
          <TextInput
            value={reflectionText}
            onChangeText={setReflectionText}
            placeholder={challengeData.completionPlaceholder || "How did it go?"}
            placeholderTextColor={colors.input.placeholder}
            multiline
            maxLength={5000}
            textAlignVertical="top"
            style={[styles.textAreaInput, { color: colors.text.primary }]}
          />
        </Surface>
      </Page>

      <IRLConfirmationModal
        visible={showIRLModal}
        onClose={() => setShowIRLModal(false)}
        onConfirm={handleIRLConfirm}
      />

      {exitSheet}
    </>
  );
};

const styles = StyleSheet.create({
  recorderBlock: {
    gap: spacing.md,
  },
  pacingRow: {
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  stepBadge: {
    gap: spacing.sm,
  },
  reflectionHeader: {
    gap: spacing.sm,
  },
  stepChip: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  tipText: {
    lineHeight: 22,
  },
  // ── the program look: the text on the day frame's sheet ──
  // The sheet's rows start at the screen gutter (16); its text starts at 24.
  sheetText: {
    paddingHorizontal: ZONE_TEXT_X - space.screenX,
    paddingTop: 4,
  },
  sheetChip: {
    marginBottom: spacing.lg,
  },
  sheetBlock: {
    marginTop: spacing.xl,
  },
  note: {
    marginTop: spacing.xl,
    borderRadius: radius.input,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  noteText: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  question: {
    fontFamily: fonts.semibold,
    fontWeight: "600",
    fontSize: 16,
    lineHeight: 23,
  },
  optional: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  field: {
    borderWidth: 1,
    borderRadius: radius.input,
    overflow: "hidden",
  },
  fieldInput: {
    minHeight: 160,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  textAreaSurface: {
    borderWidth: 1,
    overflow: "hidden",
  },
  textAreaInput: {
    minHeight: 200,
    padding: spacing.xl,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
  },
});

export default RealLifeChallenge;
