import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  RouteProp,
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import {
  completeModule,
  getModule,
  getPackProgress,
  markStepDone,
  startModule,
} from "../../../api/packs";
import {
  ContentBlockType,
  PackModule,
  QuizBlockContent,
  ReferenceBlockContent,
  TextBlockContent,
} from "../../../api/packs/types";
import { getProgramGoals } from "../../../api/programGoals";
import { ProgramGoal } from "../../../api/programGoals/types";
import { DailyLog } from "../../Programs/DailyLog";
import { DayDone } from "../../../components/Pack/DayDone";
import { takeGoalsAskOutcome } from "../../Programs/GoalsAsk/outcome";
import { dayTitle } from "../../Programs/ProgramDetail";
import {
  doneBlocksKey,
  mergeBlockCompletion,
  parseDoneBlocks,
  serializeDoneBlocks,
  serverDoneBlocks,
  tickRunOf,
  ticksToSend,
} from "../../../util/packs/blockCompletion";
import { classifyPackError, packErrorMessage } from "../../../util/packs/packErrors";
import {
  dayLockMessage,
  dayCloseLine,
  dayDoneTitle,
  nextOpenModuleId,
} from "../../../util/packs/dayLock";
import { ContentRenderer } from "../../../components/Pack/ContentRenderer";
import { DayStepsSheet, ReadingSheet } from "../../../components/Pack/DayChrome";
import { DayFrame, DayIslandDock } from "../../../components/Pack/DayFrame";
import type { DayFrameApi } from "../../../components/Pack/DayFrame";
import { PipWaiting } from "../../../components/Pip/PipWaiting";
import { MOMENT_SPOT, momentFxNow } from "../../../components/Pip/fx/momentFx";
import type { MomentFxId } from "../../../components/Pip/fx/momentFx";
import { dayStepFrame } from "../../../components/Pack/dayStepFrame";
import { TeachPart, teachParts } from "../../../util/packs/teachParts";
import { dayStepList } from "../../../util/packs/stepList";
import ScreenView from "../../../components/ScreenView";
import { ROUTE_NAMES } from "../../../constants/routes";
import { isFinishedActivity, useActivityStore } from "../../../stores/activity";
import {
  size,
  radius,
  borderWidth,
  space,
  staggerEntering,
  Button,
  Icon,
  IconName,
  Text,
  icons,
  spacing,
  useTheme,
  Sheet,
  SchemeStatusBar,
  ErrorState,
} from "../../../design-system";
import { showErrorBottomSheet } from "../../../util/functions/bottomSheet";
import { ExploreStackNavigationProp } from "../../../navigators/stacks/ExploreStack/types";
import { track } from "../../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../../util/analytics/analyticsEvents";
import {
  recordGrowthPointDecline,
  DeclineReason,
} from "../../../api/growthPoints";
import {
  ExposurePracticeType,
  PracticeActivityContentType,
} from "../../../api";
import { onPackBlockActivityReplaced } from "../../../utils/packActivityNavigation";
import type { QuizRunnerHandle } from "../../../components/Quiz/QuizRunner";
import {
  NO_QUIZ_FOOTER,
  QuizFooterState,
} from "../../../components/Quiz/quizFooter";
import { packFooterKind } from "../../../util/packs/packFooter";
import {
  finishedSince,
  needsDayRefetch,
  sameBlockIndex,
  takeSavedSteps,
} from "../../../util/packs/dayRefresh";
import { dayStepKey, resumeStepIndex } from "../../../util/packs/dayStep";
import { recordDayFinished } from "../../../util/packs/furthestDay";
import {
  askForReviewSoon,
  noteActiveDay,
} from "../../../util/functions/askForReview";

type PackModuleScreenRouteProp = RouteProp<
  {
    params: {
      module?: PackModule;
      packId: string;
      moduleId?: string;
      initialBlockIndex?: number;
    };
  },
  "params"
>;

/**
 * Blocks the user has to DO something in, rather than read or watch.
 *
 * One set, used by both the footer label and the skip guard. They were two
 * separate inline expressions listing ACTIVITY and FORM, six hundred lines
 * apart, so adding QUIZ to one and not the other would have produced a day
 * where the button says "Skip" and skipping it is not offered, or worse the
 * reverse.
 */
const INTERACTIVE_BLOCK_TYPES = new Set<ContentBlockType>([
  ContentBlockType.ACTIVITY,
  ContentBlockType.FORM,
  ContentBlockType.QUIZ,
]);

const PackModuleScreen = () => {
  const navigation = useNavigation<ExploreStackNavigationProp<"PackModule">>();
  const route = useRoute<PackModuleScreenRouteProp>();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const {
    module: initialModule,
    packId,
    moduleId: initialModuleId,
    initialBlockIndex,
  } = route.params;
  const { activities, isActivityCompleted } = useActivityStore();

  // If we have initialModule, use it. If not, use undefined (will fetch).
  const [module, setModule] = useState<PackModule | undefined>(initialModule);
  const [loading, setLoading] = useState(true);
  /**
   * Owned, but this day of the arc hasn't opened yet (403 PACK_DAY_LOCKED).
   * Kept distinct from "not owned" on purpose: this user has already paid, so
   * showing them a purchase prompt would be both wrong and insulting.
   */
  const [dayLocked, setDayLocked] = useState(false);
  /**
   * What the day-locked screen is allowed to claim. Null means the progress
   * call failed and the screen falls back to the one thing it can always say
   * truthfully: this day opens later.
   */
  const [lockState, setLockState] = useState<{
    lockedDay: number | null;
    currentDay: number | null;
    nextIncompleteDay: number | null;
    openModuleId: string | null;
    nextDayOpensAt: Date | string | null;
  } | null>(null);
  /**
   * WHY THIS SCREEN HAS NOTHING TO SHOW — and it is never "the content is gone"
   * unless we actually know that.
   *
   * This screen sits inside a program the user has PAID for, so every dead end
   * here costs real trust. The three cases are kept apart because the honest
   * sentence is different for each:
   *
   *  - "no-module": we were navigated here with no module id at all (a caller
   *    bug, e.g. ProgramDetail passing `moduleId: undefined`). Retrying cannot
   *    help, so that state offers two ways OUT instead of a Try again.
   *  - "not-found": the server answered 404. The day genuinely is not there.
   *  - "load-failed": anything else, which in practice is almost always the
   *    network. Retryable, and worded as a failure to LOAD rather than as
   *    missing content. When we cannot tell the two apart we land here on
   *    purpose: telling someone their paid program was deleted, when they were
   *    really just in a lift, is the far worse mistake.
   */
  const [loadError, setLoadError] = useState<
    "no-module" | "not-found" | "load-failed" | null
  >(null);
  /** Bumped by Try again to re-run the init effect. */
  const [retryToken, setRetryToken] = useState(0);
  const [isCompleting, setIsCompleting] = useState(false);
  const [showSkipConfirmation, setShowSkipConfirmation] = useState(false);
  /**
   * Why this user skipped exposure challenges in THIS module, tallied as they
   * go and sent once on completion. Accumulated rather than sent per skip
   * because the backend records exposures per module, not per activity — and
   * because a half-finished module that is abandoned should leave no trace.
   *
   * Stays null until they actually answer. Sending `{}` would read as "zero
   * avoidance" on the backend rather than "unknown", which is worse than
   * sending nothing at all.
   */
  const [skipTally, setSkipTally] = useState<{
    tooChallenging?: number;
    notNow?: number;
    eased?: number;
  } | null>(null);

  const recordSkip = (reason: DeclineReason) => {
    // IS THIS EVEN A THING WE MEASURE?
    //
    // The dialog fires for FORM blocks too, so a skipped quiz or reflection
    // used to land in the identical avoidance tally as turning down a phone
    // call. A form is not a Growth Point. Deciding that ONCE, here, is what
    // keeps the two records below from disagreeing — an earlier version gated
    // only the new record and left the legacy tally still counting forms, so
    // the leak was half-closed in a way that looked closed.
    const block = blocks[currentBlockIndex];
    const ref =
      block?.type === ContentBlockType.ACTIVITY
        ? (block.content as ReferenceBlockContent)
        : undefined;
    const isMeasurable = !!ref?.refId && !!ref?.activityType;

    if (isMeasurable) {
      // The legacy per-module tally. Only MOTIVATION belongs in the avoidance
      // bucket — "I'd need to be shown how" is a gap in our teaching, not a
      // retreat, so it lands with "not right now".
      const legacyBucket =
        reason === DeclineReason.MOTIVATION ? "tooChallenging" : "notNow";
      setSkipTally((prev) => ({
        ...(prev ?? {}),
        [legacyBucket]: ((prev?.[legacyBucket] as number | undefined) ?? 0) + 1,
      }));

      // The new record. The server independently returns `recorded: false` for
      // anything resolving to no Growth Point, so this is the first of two
      // guards rather than the only one.
      void recordGrowthPointDecline({
        contentType: ref!.activityType!,
        contentId: ref!.refId,
        reason,
        // This screen does not offer a gentler version yet. Reporting the truth
        // matters: claiming an offer we never rendered would make the record
        // read as "we gave them a way down and they still said no".
        easierOffered: false,
      });
    }

    setShowSkipConfirmation(false);
    // Defer so the sheet's close animation doesn't collide with navigation.
    // Then Pip's "step skipped" moment on the practice card (the sneaker car takes the card away), then the next step.
    setTimeout(() => momentThen("step-skipped", proceedToNext), 350);
  };

  /**
   * "I said it out loud instead": they did the speaking, just not through the
   * AI call. That is not a decline, so nothing goes to the Growth Point record
   * or the avoidance tally. It only moves on, like the other answers.
   */
  const skipSaidOutLoud = () => {
    setShowSkipConfirmation(false);
    setTimeout(() => momentThen("step-skipped", proceedToNext), 350);
  };

  /**
   * PIP'S MOMENTS ON THE DAY'S STEPS (founder's finals, placement option A, 2026-11-28). They play on the step's own Pip
   * (DayFrame.playMoment), then the day goes on:
   *   step done      Next on a step that has a Pip (start, close, from yesterday, a practice or log card that is done):
   *                  he ticks the step off, a fast-forward zips past, then the next step slides in. A step with no Pip
   *                  (a lesson, a quiz, the video) moves on at once, as before.
   *   step skipped   after the "why" sheet of a skipped practice has closed.
   *   day start      the first time a Pip comes up on this visit (the start step; or the step a half-done day opens on).
   * One at a time: a tap while one plays does nothing.
   */
  const frameApi = useRef<DayFrameApi | null>(null);
  const momentBusy = useRef(false);
  const dayStartPlayed = useRef(false);
  const momentThen = (id: MomentFxId, go: () => void) => {
    if (momentBusy.current) return;
    const api = frameApi.current;
    if (!api?.pip()) {
      go();
      return;
    }
    momentBusy.current = true;
    void api
      .playMoment(id)
      .catch(() => undefined)
      .finally(() => {
        momentBusy.current = false;
        go();
      });
  };

  // Wizard State - Initialize with passed index or 0
  const [currentBlockIndex, setCurrentBlockIndex] = useState(
    initialBlockIndex || 0,
  );

  // Update currentBlockIndex if initialBlockIndex changes (e.g. from back navigation)
  useEffect(() => {
    if (initialBlockIndex !== undefined) {
      setCurrentBlockIndex(initialBlockIndex);
    }
  }, [initialBlockIndex]);

  // Interactive Block Completion Tracking (ACTIVITY + FORM)
  const [completedInteractiveBlocks, setCompletedInteractiveBlocks] = useState<
    Set<string>
  >(new Set());

  /**
   * How far through the ARC this module sits — "3 of 9", not just "3".
   *
   * The header used to read "Module 3 · Step 2 of 5", which answers where you
   * are inside the module and leaves the bigger question open: three of what?
   * A visible finish line is what lets the goal-gradient pull work at all, and
   * it was missing at exactly the moment someone is doing the work.
   *
   * Null until it loads, and null forever if the fetch fails — the label falls
   * back to what it said before rather than blocking the screen. Nobody should
   * be kept from a module because we could not count it.
   */
  const [arc, setArc] = useState<{ total: number } | null>(null);

  // Persistent mapping of block IDs to activity instance IDs
  const [blockToActivityMap, setBlockToActivityMap] = useState<
    Map<string, string>
  >(new Map());

  // Force refresh from store on focus, and potentially re-fetch if needed
  useFocusEffect(
    useCallback(() => {
      console.log(
        "[PackModule] Screen focused. Refreshing interactive block status.",
      );

      const refreshInteractiveBlocks = async () => {
        if (!module?.blocks) return;
        const completed = new Set<string>();

        // Check ACTIVITY blocks via store
        if (blockToActivityMap.size > 0) {
          module.blocks.forEach((block) => {
            if (block.type === ContentBlockType.ACTIVITY) {
              const activityId = blockToActivityMap.get(block.id);
              const isComp = activityId
                ? isActivityCompleted(activityId)
                : false;

              console.log(`[PackModule Debug] ACTIVITY Block ${block.id}`, {
                activityId,
                storeSaysCompleted: isComp,
                inCompletedSet: completedInteractiveBlocks.has(block.id),
              });

              if (activityId && isActivityCompleted(activityId)) {
                completed.add(block.id);
              }
            }
          });
        }

        // Check FORM blocks via AsyncStorage
        const formBlocks = module.blocks.filter(
          (b) => b.type === ContentBlockType.FORM,
        );
        for (const block of formBlocks) {
          const key = `pack-${packId}-module-${module.id}-form-${block.id}`;
          const val = await AsyncStorage.getItem(key);
          if (val === "true") {
            completed.add(block.id);
          }
        }

        // QUIZ blocks say so themselves. The server decides this from the
        // answer history rather than from anything on the phone, so a reinstall
        // does not make somebody sit the same quiz twice, and a second run of
        // the program correctly shows them unanswered again.
        module.blocks.forEach((block) => {
          if (block.type !== ContentBlockType.QUIZ) return;
          if ((block.content as QuizBlockContent).completed) {
            completed.add(block.id);
          }
        });

        // ADDED TO, NEVER REPLACED BY. `completed` is only what we can prove
        // right now, and a retry in flight makes it prove LESS: the block's
        // activity id has been overwritten with the new, unfinished attempt.
        // Replacing here is what would let an abandoned retry un-finish a step
        // that was genuinely done. See util/packs/blockCompletion.
        setCompletedInteractiveBlocks((prev) => {
          const next = mergeBlockCompletion(prev, completed);
          if (next !== prev && module?.id) {
            void AsyncStorage.setItem(
              doneBlocksKey(packId, module.id, tickRunOf(module)),
              serializeDoneBlocks(next),
            ).catch(() => {
              /* The screen is still correct this session; the latch refills
                 from the derived snapshot on the next visit. */
            });
          }
          return next;
        });
      };

      refreshInteractiveBlocks();
    }, [module, blockToActivityMap, isActivityCompleted, activities, packId]),
  );

  const navigateToHomeFallback = useCallback(() => {
    const appNavigation = navigation.getParent();

    if (appNavigation) {
      (appNavigation.navigate as any)("Root", {
        screen: ROUTE_NAMES.HOME,
      });
      return;
    }

    navigation.navigate("Explore" as never);
  }, [navigation]);

  /**
   * ── THE GOAL GATE ─────────────────────────────────────────────────────────
   * A program asks one question before day 1, and this is where it is asked.
   *
   * IT SITS HERE, not in the callers. Home's recommendation card, the daily
   * plan, DonePractice's "next module" and half a dozen activity screens all
   * navigate straight to PackModule. A check in each of them is a check
   * somebody forgets to add to the seventh one. Every road passes through here.
   *
   * THE LIST IS REQUIRED (founder decision, 2026-10-10). Later days are built
   * on it, so backing out of the ask leaves the program instead of opening the
   * day. The server says `needsAsk` on every day until there is a list, so it
   * is asked again the next time they open the program.
   *
   * THE DAY WAITS FOR THE CHECK. The spinner stays up until the check is
   * done, so nobody can start a step and then be asked in the middle of it.
   * If the check fails, the day does not open: the person sees an error and
   * is taken back. No exceptions, so a day never runs without its list.
   *
   * ONCE PER VISIT. `offeredRef` stops a loop: when focus comes back from the
   * ask, the ask's own outcome decides (see GoalsAsk/outcome.ts), not another
   * request.
   */
  const offeredRef = useRef(false);
  const refetchAfterGoalsRef = useRef(false);
  const [gateReady, setGateReady] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const leave = () => {
        // The home fallback can keep this screen mounted. Coming back to it
        // must run the check again, not open the day unchecked.
        offeredRef.current = false;
        if (navigation.canGoBack()) navigation.goBack();
        else navigateToHomeFallback();
      };
      if (offeredRef.current) {
        const outcome = takeGoalsAskOutcome(packId);
        if (outcome === "left") {
          leave();
          return;
        }
        if (outcome === "saved") {
          // The day was fetched before the list existed, and the server fills
          // the list into the day's text when it builds it. Without a refetch,
          // a person who names their list on day 7 reads day 7's "you did not
          // name any" section straight after naming them.
          refetchAfterGoalsRef.current = true;
          setRetryToken((token) => token + 1);
        }
        setGateReady(true);
        return;
      }
      offeredRef.current = true;
      let alive = true;
      let settled = false;
      getProgramGoals(packId)
        .then((state) => {
          if (!alive) return;
          settled = true;
          // The report comes first. It is only ever owed once the work is
          // finished, so the two can never both be true, but if a bug ever made
          // them both true, asking for goals from somebody who already has some
          // is the worse mistake.
          if (state.needsReport) {
            navigation.navigate("ProgramGoalsReport", { packId });
            return;
          }
          if (state.needsAsk) {
            navigation.navigate("ProgramGoalsAsk", { packId });
            return;
          }
          setGateReady(true);
        })
        .catch((err) => {
          if (!alive) return;
          settled = true;
          // Not owned: the module loader already sends them to buy it. A
          // second message and a second navigation would fight it.
          if (classifyPackError(err) === "NOT_OWNED") return;
          showErrorBottomSheet(
            "Could not open this day",
            "Check your connection and try again.",
          );
          leave();
        });
      return () => {
        alive = false;
        // Focus left before the answer came back (a notification tap, say).
        // The answer is dropped, so the check must run again on return.
        if (!settled) offeredRef.current = false;
      };
    }, [packId, navigation, navigateToHomeFallback]),
  );

  // The arc position. Deliberately its own effect and its own failure path:
  // it is decoration on the header, and must never delay or break the module.
  useEffect(() => {
    let alive = true;
    getPackProgress(packId)
      .then((p) => {
        if (!alive) return;
        // Only the total. A completed count was stored here and never read —
        // and the label needs the denominator, not the numerator.
        setArc({ total: p.modules.length });
      })
      .catch(() => {
        /* Header falls back to the un-totalled label. Not worth a toast. */
      });
    return () => {
      alive = false;
    };
  }, [packId]);

  /**
   * ── THE START MUST BE REMEMBERED ──────────────────────────────────────────
   * Marking the module started used to be fire-and-forget. When that request
   * failed for a transient reason the server never learned the module began,
   * so every later `completeModule` failed too: the day never recorded, the
   * next day never unlocked, and the user got an error on every tap of
   * Complete with nothing they could do about it.
   *
   * So the outcome is latched. A ref, not state: nothing renders from it, and
   * it must be readable by `handleComplete` without waiting for a re-render.
   */
  const startedOkRef = useRef(false);

  /**
   * Returns what happened, not just whether it worked:
   *  - "ok"      the server has the start.
   *  - "handled" it failed for a reason we have already answered on screen
   *              (the pack is finished) — the caller must stay quiet.
   *  - "failed"  transient. The caller decides what to say.
   */
  const runStartModule = useCallback(
    async (moduleId: string): Promise<"ok" | "handled" | "failed"> => {
      try {
        await startModule(packId, moduleId);
        startedOkRef.current = true;
        return "ok";
      } catch (err: any) {
        startedOkRef.current = false;
        console.log("Failed to mark start", err);
        /**
         * THE SERVER REFUSED, AND IT WILL REFUSE EVERY RETRY.
         *
         * A module this person never finished, on a program that IS finished, is
         * the one thing `startModule` will not accept: reopening a day-gated arc
         * has to move `startedAt`, which re-locks every later day, so the server
         * makes it an explicit restart instead of a silent side effect.
         *
         * This used to be tested inline here, and every part of that test was
         * wrong (status, field name and text — see `classifyPackError`), so the
         * branch never ran and the refusal fell through to the transient path
         * below. `classifyPackError` owns the shape now, where it is tested.
         */
        const kind = classifyPackError(err);
        if (kind === "PACK_COMPLETED") {
          const message = packErrorMessage(kind);
          if (message) {
            showErrorBottomSheet(message.title, message.body);
          }
          if (navigation.canGoBack()) {
            navigation.goBack();
          } else {
            navigateToHomeFallback();
          }
          return "handled";
        }
        return "failed";
      }
    },
    [packId, navigation, navigateToHomeFallback],
  );

  /**
   * ── LATER BLOCKS BUILT FROM TODAY'S ANSWERS ───────────────────────────────
   * The week review (and a form box that opens with an earlier answer) is
   * built by the server from what this person saved, when the day loads. On
   * Panic Button day 7 the willingness question sits one step above "Your
   * week", so the review showed the day 1 number as the latest one.
   *
   * When focus comes back after a save, the day is fetched again, but only
   * when such a block comes after the saved step. See util/packs/dayRefresh.
   *
   * `finishedAtLoadRef` is every activity the phone knew was finished when
   * the content arrived, so only a step finished after that counts as new.
   */
  const finishedAtLoadRef = useRef<Set<string>>(new Set());
  const markContentFresh = useCallback(
    (moduleId: string) => {
      finishedAtLoadRef.current = new Set(
        useActivityStore
          .getState()
          .activities.filter(isFinishedActivity)
          .map((a) => a.id),
      );
      // A save made before this content was fetched is already in it.
      takeSavedSteps(packId, moduleId);
    },
    [packId],
  );

  useEffect(() => {
    const initModule = async () => {
      try {
        setLoading(true);
        setLoadError(null);

        const targetModuleId = initialModule?.id || initialModuleId;
        if (!targetModuleId) {
          console.error("No module ID provided");
          // Never fall through to the spinner. Without this the screen sat on
          // "Loading content..." with no header, no back button and nothing to
          // press, inside a program the user had paid for.
          setLoadError("no-module");
          return;
        }

        // Still not awaited: the module must open whether or not the server
        // records the start. The difference is that the outcome is now kept,
        // so Complete can repair it later. See `runStartModule`.
        void runStartModule(targetModuleId);

        if (
          !refetchAfterGoalsRef.current &&
          initialModule &&
          initialModule.blocks &&
          initialModule.blocks.length > 0
        ) {
          setModule(initialModule);
          markContentFresh(initialModule.id);
          setLoading(false);
          // Track session started — module loaded from nav params
          track(ANALYTICS_EVENTS.PRACTICE_SESSION_STARTED, {
            packId,
            moduleId: initialModule.id,
            moduleTitle: initialModule.title,
            totalBlocks: initialModule.blocks.length,
          });
          return;
        }

        console.log("Fetching module full content via getModule API...");
        // NO FALLBACK. This used to catch every error and retry with getPack,
        // which returned modules WITHOUT blocks — so a "you haven't bought
        // this" refusal rendered as a real pack title, a progress bar reading
        // "1 of 1" (nothing to count), and "No content available". A paywall
        // that looks like a broken screen is worse than either. getPack is now
        // owners-only server-side, so there is nothing to fall back to.
        let fullModule;
        try {
          fullModule = await getModule(packId, targetModuleId);
        } catch (apiError: any) {
          // Shared classifier, so this screen and ContentRenderer cannot drift
          // apart on what a refusal means. Tested in util/packs/__tests__.
          const kind = classifyPackError(apiError);

          // They don't own the pack. Send them where they can buy it —
          // Programs lives in the Explore tab's stack, reached through the
          // parent navigator the same way navigateToHomeFallback does.
          if (kind === "NOT_OWNED") {
            track(ANALYTICS_EVENTS.PROGRAMS_LIST_OPENED, {
              source: "pack_not_owned",
            });
            const appNavigation = navigation.getParent();
            if (appNavigation) {
              (appNavigation.navigate as any)("Root", {
                screen: ROUTE_NAMES.EXPLORE,
                params: { screen: "Programs" },
              });
            } else {
              navigation.navigate("Explore" as never);
            }
            return;
          }

          // They DO own it, this day just hasn't unlocked yet. Different
          // situation, different answer — never a purchase prompt.
          if (kind === "DAY_LOCKED") {
            // Ask what IS open before saying anything. Without this the screen
            // could only guess, and it guessed wrong: it told people today's
            // work was waiting for them at the very moment they had just
            // finished it. The progress endpoint knows the truth and is a
            // separate call, so a 403 on the module does not block it.
            try {
              const progress = await getPackProgress(packId);
              const locked = progress.modules.find(
                (m) => m.moduleId === targetModuleId,
              );
              setLockState({
                lockedDay: locked?.dayIndex ?? null,
                currentDay: progress.currentDay ?? null,
                nextIncompleteDay: progress.nextIncompleteDay ?? null,
                // The module to send them to if there IS open work. Only
                // meaningful when that day is at or behind the clock.
                openModuleId:
                  progress.modules.find(
                    (m) =>
                      m.dayIndex != null &&
                      m.dayIndex === progress.nextIncompleteDay &&
                      m.status !== "COMPLETED" &&
                      m.unlocked !== false,
                  )?.moduleId ?? null,
                nextDayOpensAt: progress.nextDayOpensAt ?? null,
              });
            } catch {
              // Say the vague-but-true thing rather than nothing at all.
              setLockState(null);
            }
            setDayLocked(true);
            return;
          }

          // Anything else is a genuine failure and must surface as one rather
          // than as an empty screen.
          throw apiError;
        }

        if (fullModule) {
          setModule(fullModule);
          markContentFresh(fullModule.id);
          // Track session started — module loaded from API
          track(ANALYTICS_EVENTS.PRACTICE_SESSION_STARTED, {
            packId,
            moduleId: fullModule.id,
            moduleTitle: fullModule.title,
            totalBlocks: fullModule.blocks?.length ?? 0,
          });
        } else {
          console.error("Module data is empty/not found even after fallback");
          setLoadError("load-failed");
        }
      } catch (err: any) {
        console.error("Failed to fetch module details", err);
        // A FAILED FETCH IS NOT DELETED CONTENT. This used to leave `module`
        // null and drop the user on a bare "Module not found." — telling
        // someone inside a paid program that their day does not exist, when
        // the real answer was that the request did not arrive.
        //
        // 404 is the one status that genuinely means gone. Everything else,
        // including a request that never reached a server at all (no
        // `response`), is treated as retryable on purpose: over-promising a
        // retry costs a tap, and wrongly claiming their content is missing
        // costs their trust in the program they bought.
        setLoadError(err?.response?.status === 404 ? "not-found" : "load-failed");
      } finally {
        setLoading(false);
      }
    };

    initModule();
  }, [
    initialModule,
    initialModuleId,
    markContentFresh,
    navigateToHomeFallback,
    navigation,
    packId,
    runStartModule,
    retryToken,
  ]);

  // The module the screen shows now, for a fetch that answers later.
  const moduleRef = useRef(module);
  useEffect(() => {
    moduleRef.current = module;
  }, [module]);

  // Back from a step: fetch the day again when a later block was built from
  // answers that just changed. Quiet on purpose: no spinner, no second
  // startModule, the person stays on the step they were on, and a failed
  // fetch keeps the day as it is on screen.
  useFocusEffect(
    useCallback(() => {
      if (!module?.blocks?.length) return;
      const changed = [
        ...takeSavedSteps(packId, module.id),
        ...finishedSince(
          module.blocks,
          blockToActivityMap,
          finishedAtLoadRef.current,
          (id) => activities.some((a) => a.id === id && isFinishedActivity(a)),
        ),
      ];
      if (!needsDayRefetch(module.blocks, changed)) return;

      const before = module.blocks;
      const moduleId = module.id;
      markContentFresh(moduleId);
      getModule(packId, moduleId)
        .then((fresh) => {
          if (!fresh?.blocks?.length || moduleRef.current?.id !== moduleId) return;
          setModule(fresh);
          setCurrentBlockIndex((index) => sameBlockIndex(before, fresh.blocks, index));
        })
        .catch((err) => {
          console.warn("[PackModule] Could not fetch the day again after a save", err);
        });
    }, [module, packId, blockToActivityMap, activities, markContentFresh]),
  );

  /**
   * Seed the completion latch before anything derives from it.
   *
   * Without this the record only lives as long as the screen does, so an
   * abandoned retry would survive one visit and then lose the block on the
   * next mount — the same failure, just delayed by a navigation.
   */
  useEffect(() => {
    if (!module?.id) return;
    let alive = true;
    AsyncStorage.getItem(doneBlocksKey(packId, module.id, tickRunOf(module)))
      .then((raw) => {
        if (!alive) return;
        const latched = parseDoneBlocks(raw);
        if (latched.size === 0) return;
        setCompletedInteractiveBlocks((prev) =>
          mergeBlockCompletion(prev, latched),
        );
      })
      .catch(() => {
        /* No latch is recoverable: the derived snapshot refills it. */
      });
    return () => {
      alive = false;
    };
  }, [packId, module?.id]);

  /**
   * Steps finished on another phone come with the day from the server, and
   * join the ticks this phone already has (D1, 10 Nov 2026). Without this a
   * day half done on one phone showed as not done on the other.
   */
  useEffect(() => {
    if (!module?.id) return;
    const fromServer = serverDoneBlocks(module);
    if (fromServer.size === 0) return;
    const moduleId = module.id;
    setCompletedInteractiveBlocks((prev) => {
      const next = mergeBlockCompletion(prev, fromServer);
      if (next !== prev) {
        void AsyncStorage.setItem(
          doneBlocksKey(packId, moduleId, tickRunOf(module)),
          serializeDoneBlocks(next),
        ).catch(() => {
          /* The server sends them again on the next load. */
        });
      }
      return next;
    });
  }, [packId, module]);

  /**
   * Send this phone's ticks the server does not have yet, so the other
   * phone sees them (D1, 10 Nov 2026). Best effort: offline, the tick still
   * shows here, and a failed send is tried again on a later change or the
   * next load of the day. The answer carries the other phone's ticks too.
   */
  const sentTicksRef = useRef<{ moduleId: string | null; ids: Set<string> }>({
    moduleId: null,
    ids: new Set(),
  });
  useEffect(() => {
    if (!module?.id || !module.blocks?.length) return;
    const moduleId = module.id;
    if (sentTicksRef.current.moduleId !== moduleId) {
      sentTicksRef.current = { moduleId, ids: new Set() };
    }
    const sent = sentTicksRef.current.ids;
    const tickable = new Set(
      module.blocks
        .filter((b) => INTERACTIVE_BLOCK_TYPES.has(b.type))
        .map((b) => b.id),
    );
    const pending = ticksToSend(
      completedInteractiveBlocks,
      serverDoneBlocks(module),
      tickable,
      sent,
    );
    const run = tickRunOf(module);
    pending.forEach((blockId) => {
      sent.add(blockId);
      void markStepDone(packId, moduleId, blockId, run).then((res) => {
        if (res === null) {
          sent.delete(blockId);
          return;
        }
        // Not saved: the program was restarted on the other phone after this
        // day loaded. Take nothing from the answer; the next load of the day
        // brings the new run (E1).
        if (!res.applied || res.run !== run) return;
        if (moduleRef.current?.id !== moduleId || res.ids.length === 0) return;
        setCompletedInteractiveBlocks((prev) =>
          mergeBlockCompletion(prev, new Set(res.ids)),
        );
      });
    });
  }, [packId, module, completedInteractiveBlocks]);

  /**
   * Back to the step they left, so Continue on Home means continue. Kept on
   * the phone by step id, because a day can change between visits. A route
   * that names its step (coming back from an activity) wins. The screen waits
   * on this so step 1 never flashes first.
   */
  const [stepReady, setStepReady] = useState(false);
  const moduleId = module?.id;
  useEffect(() => {
    if (!moduleId) return;
    if (initialBlockIndex !== undefined) {
      setStepReady(true);
      return;
    }
    let alive = true;
    AsyncStorage.getItem(dayStepKey(packId, moduleId))
      .catch(() => null)
      .then((saved) => {
        if (!alive) return;
        setCurrentBlockIndex(resumeStepIndex(moduleRef.current?.blocks, saved));
        setStepReady(true);
      });
    return () => {
      alive = false;
    };
  }, [packId, moduleId, initialBlockIndex]);

  useEffect(() => {
    const stepId = module?.blocks?.[currentBlockIndex]?.id;
    if (!stepReady || !module?.id || !stepId) return;
    void AsyncStorage.setItem(dayStepKey(packId, module.id), stepId).catch(() => {
      /* Costs only the resume point: the day opens at step 1. */
    });
  }, [packId, module?.id, module?.blocks, currentBlockIndex, stepReady]);

  // Load persistent block-to-activity mapping on mount
  useEffect(() => {
    if (!module) return;
    const loadMapping = async () => {
      try {
        const key = `pack-${packId}-module-${module.id}-block-activity-map`;
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
          const parsed = JSON.parse(stored);
          setBlockToActivityMap(new Map(Object.entries(parsed)));
        }
      } catch (error) {
        console.error("Failed to load block-activity mapping:", error);
      }
    };
    loadMapping();
  }, [packId, module?.id]);

  // Save block-to-activity mapping whenever it changes
  useEffect(() => {
    if (!module) return;
    const saveMapping = async () => {
      try {
        const key = `pack-${packId}-module-${module.id}-block-activity-map`;
        const obj = Object.fromEntries(blockToActivityMap);
        await AsyncStorage.setItem(key, JSON.stringify(obj));
      } catch (error) {
        console.error("Failed to save block-activity mapping:", error);
      }
    };
    if (blockToActivityMap.size > 0) {
      saveMapping();
    }
  }, [blockToActivityMap, packId, module?.id]);

  // Synchronize completed interactive blocks with the activity store
  useEffect(() => {
    if (module?.blocks && blockToActivityMap.size > 0) {
      const completed = new Set<string>();
      module.blocks.forEach((block) => {
        if (block.type === ContentBlockType.ACTIVITY) {
          const activityId = blockToActivityMap.get(block.id);
          const isCompleted = activityId
            ? isActivityCompleted(activityId)
            : false;

          if (isCompleted) {
            completed.add(block.id);
          }
        }
      });

      // Additive, via the shared rule rather than a second copy of it. This
      // effect already merged by hand, which is exactly how the two drift:
      // the focus effect above used to REPLACE, and only one of the two was
      // wrong. One implementation, one place to read why.
      setCompletedInteractiveBlocks((prev) => {
        const next = mergeBlockCompletion(prev, completed);
        if (next !== prev && module?.id) {
          void AsyncStorage.setItem(
            doneBlocksKey(packId, module.id, tickRunOf(module)),
            serializeDoneBlocks(next),
          ).catch(() => {
            /* Recoverable: the latch refills from the derived snapshot. */
          });
        }
        return next;
      });
    }
  }, [activities, module?.blocks, module?.id, packId, blockToActivityMap, isActivityCompleted]);

  /**
   * ── A LESSON, PART BY PART ────────────────────────────────────────────────
   * A long teach block shows one part per screen (program UX review,
   * 2026-11-25). The footer's Next and Back move through the parts first, and
   * the round list button shows "2/4" and opens text size and the parts.
   * A new step always opens on its first part.
   */
  const [partIndex, setPartIndex] = useState(0);
  const [textSize, setTextSize] = useState(16);
  const [daySheetOpen, setDaySheetOpen] = useState(false);
  const [readingSheetOpen, setReadingSheetOpen] = useState(false);
  /** Day done: the next day's own title, for the tomorrow card. */
  const [nextDayTitle, setNextDayTitle] = useState<string | null>(null);
  useEffect(() => {
    setPartIndex(0);
  }, [currentBlockIndex]);

  const handleNext = () => {
    if (module?.blocks && currentBlockIndex < module.blocks.length - 1) {
      setCurrentBlockIndex((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (partIndex > 0) {
      setPartIndex((p) => p - 1);
      return;
    }
    if (currentBlockIndex > 0) {
      setCurrentBlockIndex((prev) => prev - 1);
    }
  };

  // Callback for when an activity is created (called by ContentRenderer)
  const handleActivityCreated = useCallback(
    (blockId: string, activityId: string) => {
      console.log(
        "Activity created for block:",
        blockId,
        "with ID:",
        activityId,
      );
      setBlockToActivityMap((prev) => new Map(prev).set(blockId, activityId));
    },
    [],
  );

  // A program call that redialled on a fresh activity reports the new id
  // here, so finishing that call still ticks its block.
  useEffect(
    () => onPackBlockActivityReplaced(handleActivityCreated),
    [handleActivityCreated],
  );

  // Callback for when a form is completed (called by ContentRenderer)
  const handleFormCompleted = useCallback((blockId: string) => {
    console.log("Form completed for block:", blockId);

    // Track form completion
    track(ANALYTICS_EVENTS.ACTIVITY_COMPLETED, {
      packId,
      ...(module?.id ? { moduleId: module.id } : {}),
      blockId,
      type: 'FORM'
    });

    setCompletedInteractiveBlocks((prev) => {
      const next = new Set(prev);
      next.add(blockId);
      return next;
    });
  }, [packId, module?.id]);

  /**
   * Every question in a QUIZ block has been answered.
   *
   * Nothing is written to the phone here. Each answer was already sent to the
   * server as it was given, and the server decides on the next load whether the
   * block is done. This only moves the footer out of "Skip" for the rest of
   * this sitting.
   */
  const handleQuizCompleted = useCallback((blockId: string) => {
    track(ANALYTICS_EVENTS.ACTIVITY_COMPLETED, {
      packId,
      ...(module?.id ? { moduleId: module.id } : {}),
      blockId,
      type: "QUIZ",
    });

    setCompletedInteractiveBlocks((prev) => {
      const next = new Set(prev);
      next.add(blockId);
      return next;
    });
  }, [packId, module?.id]);

  /**
   * The quiz on the current step, when there is one, and what its button would
   * do. The bottom bar becomes that button (see util/packs/packFooter), so
   * Check is never below the fold while the bar says "Skip".
   */
  const quizRef = useRef<QuizRunnerHandle>(null);
  const [quizFooter, setQuizFooter] = useState<QuizFooterState>(NO_QUIZ_FOOTER);
  // A new step starts with no quiz state. A quiz on it reports its own.
  useEffect(() => {
    setQuizFooter(NO_QUIZ_FOOTER);
  }, [currentBlockIndex]);

  // Completion State
  const [showSuccess, setShowSuccess] = useState(false);
  /** The day just finished is the furthest they have reached (util/packs/furthestDay): DayDone adds "further than ever". */
  const [furthestDay, setFurthestDay] = useState(false);
  // Pip's day-done moment (founder pick M5: Star burst) plays inside the day-done view itself (DayDone).
  /** Handed to DailyLog so it does not refetch what handleComplete just read. */
  const [goalsAfterModule, setGoalsAfterModule] = useState<
    ProgramGoal[] | undefined
  >(undefined);
  const [hideDailyLog, setHideDailyLog] = useState(false);
  const [nextModuleId, setNextModuleId] = useState<string | null>(null);
  /**
   * Set only when the module they just finished was the last OPEN one — i.e.
   * the arc continues but tomorrow is tomorrow. Lets the success screen close
   * the day out loud instead of just quietly dropping the "next" button, which
   * reads as the app having run out of things to say.
   */
  const [dayClose, setDayClose] = useState<{
    finishedDay: number | null;
    nextDay: number | null;
    currentDay: number | null;
    nextDayOpensAt: Date | string | null;
  } | null>(null);

  const handleComplete = async () => {
    if (!module) return;
    try {
      setIsCompleting(true);

      // REPAIR THE START BEFORE COMPLETING. The server refuses to complete a
      // module it never saw begin, so a start that failed at open time used to
      // break Complete permanently: every tap failed, the day never recorded,
      // and the next day never unlocked. One retry here closes that hole.
      if (!startedOkRef.current) {
        const started = await runStartModule(module.id);
        // "handled" already said its piece and is navigating away.
        if (started === "handled") return;
        if (started === "failed") {
          showErrorBottomSheet(
            "Your work is safe",
            "Your work is not lost. Check your connection and tap Complete again.",
            undefined,
            undefined,
            { pip: "work-safe" },
          );
          return;
        }
      }

      // skipTally is null unless they answered the "why" question, and null is
      // the honest signal for "unknown" -- see completeModule.
      await completeModule(packId, module.id, skipTally);
      noteActiveDay();
      // the furthest day reached, on the phone (checked once the day is saved; a failure answers "no")
      setFurthestDay(await recordDayFinished(packId, module.orderIndex));
      // A finished day opens at step 1 again.
      void AsyncStorage.removeItem(dayStepKey(packId, module.id)).catch(() => {});

      // Check for next module
      // This module's own day, for the goal chips below.
      let thisDay: number | null = null;
      let finishedOnLastDay = false;
      try {
        const result = await getPackProgress(packId);

        // WHICH MODULE COMES NEXT, and why it is not a question this screen
        // answers itself: see `nextOpenModuleId`. The short version is that the
        // two tests that used to live here (pack COMPLETED, module NOT_STARTED)
        // silently removed this button for anybody repeating a program they had
        // already finished, which is the whole of a second pass.
        //
        // The pack context is what keeps the narrow half of the COMPLETED test:
        // on a finished arc every day is behind the clock, so `unlocked` alone
        // would also offer a day that was SKIPPED and never done, and the server
        // refuses to start that one.
        const nextMod = result.modules.find(
          (m) => m.orderIndex === module.orderIndex + 1,
        );
        setNextModuleId(
          nextOpenModuleId(result.modules, module.orderIndex, {
            packStatus: result.packStatus,
            arcDays: result.arcDays,
          }),
        );

        // What to say instead. `dayIndex` is this module's own day, so a
        // finished day can close itself honestly rather than going quiet.
        // A finished pack never reaches this: every day of it is behind the
        // clock, so none of its modules can come back `unlocked: false`.
        const finishedDay =
          result.modules.find((m) => m.moduleId === module.id)?.dayIndex ?? null;
        thisDay = finishedDay;
        finishedOnLastDay =
          finishedDay != null &&
          finishedDay >=
            Math.max(...result.modules.map((m) => m.dayIndex ?? 0));
        setNextDayTitle(nextMod?.title ? nextMod.title : null);
        setDayClose(
          nextMod && nextMod.unlocked === false
            ? {
                finishedDay,
                nextDay: nextMod.dayIndex ?? null,
                currentDay: result.currentDay ?? null,
                // How long the wait is, not the word "tomorrow" — which is
                // wrong for anyone finishing a day after midnight, and wrong
                // anyway because the gate is 24h from the start.
                nextDayOpensAt: result.nextDayOpensAt ?? null,
              }
            : null,
        );
      } catch (e) {
        console.warn("Failed to find next module", e);
      }

      // Track module completion
      track(ANALYTICS_EVENTS.PRACTICE_SESSION_ENDED, {
        packId,
        moduleId: module.id,
        moduleTitle: module.title,
        completedBlocks: completedInteractiveBlocks.size,
        totalBlocks: module.blocks?.length ?? 0,
      });

      // ── THE REPORT IS THE LAST DAY'S ENDING ────────────────────────────
      // A program that asked for goals does not close on the last module. It
      // closes when the user says what happened to each one, and this is the
      // moment to ask: they are still here, and they have just finished.
      //
      // `replace`, not `navigate`, so "Done" on the report lands where the
      // module was entered from rather than back on a finished module.
      //
      // Wrapped and swallowed: a failure here shows the ordinary success screen
      // and the goal gate catches them next time. Finishing a module must never
      // fail because we could not fetch a question.
      try {
        const goalState = await getProgramGoals(packId);
        setGoalsAfterModule(goalState.goals);
        // "Did any of these happen?" only from the day the program first asks
        // for one of these acts. On Art of Disclosure day 1 nobody has been
        // asked to tell anyone yet.
        const from = goalState.harness?.logFromDay;
        // A fear list asks "It happened / Partly / It did not" in its own
        // step on the last day, so the chips would ask the same thing twice
        // (founder, B9, 2026-11-05).
        const lastDay = finishedOnLastDay;
        const fearList = goalState.harness?.answerType === "prediction";
        setHideDailyLog(
          (from != null && thisDay != null && thisDay < from) ||
            (fearList && lastDay),
        );
        if (goalState.needsReport) {
          navigation.replace("ProgramGoalsReport", { packId });
          return;
        }
      } catch {
        /* Fall through to the normal success screen. */
      }

      setShowSuccess(true);
    } catch (error) {
      console.error("Failed to complete module", error);
      // The app's own error sheet, not a raw OS alert.
      showErrorBottomSheet(
        "Your work is safe",
        "Your work is not lost. Check your connection and tap Complete again.",
        undefined,
        undefined,
        { pip: "work-safe" },
      );
    } finally {
      setIsCompleting(false);
    }
  };

  const handleFooterAction = () => {
    const parts = lessonPartsOf(blocks[currentBlockIndex]);
    if (parts.length > 1 && partIndex < parts.length - 1) {
      setPartIndex((p) => p + 1);
      return;
    }
    const currentBlock = blocks[currentBlockIndex];
    const isInteractiveBlock = INTERACTIVE_BLOCK_TYPES.has(
      currentBlock?.type as ContentBlockType,
    );
    const isBlockCompleted = completedInteractiveBlocks.has(
      currentBlock?.id || "",
    );

    // Ask why only when a practice step is skipped. The reasons ("Too big a
    // jump right now") are for practice, and recordSkip counts nothing for a
    // quiz or a form anyway, so for those the sheet only asked a question
    // that went nowhere (founder, BTT B5 and Bouncing Back B9, 2026-11-05).
    const isActivity = currentBlock?.type === ContentBlockType.ACTIVITY;
    if (isInteractiveBlock && isActivity && !isBlockCompleted && module?.isMandatory) {
      setShowSkipConfirmation(true);
      return;
    }
    // "Skip" on a card that is not done is not a step done: no moment
    if (isInteractiveBlock && !isBlockCompleted) {
      proceedToNext();
      return;
    }

    momentThen("step-done", proceedToNext);
  };

  const proceedToNext = () => {
    if (isLastBlock) {
      handleComplete();
    } else {
      handleNext();
    }
  };

  const handleNextModule = () => {
    if (nextModuleId) {
      // Reset state for new module
      setShowSuccess(false);
      setCurrentBlockIndex(0);
      setLoading(true);
      // Navigate to self with new params - essentially resetting the screen.
      //
      // `moduleId`, NOT a stub `module` object. Passing `{ id }` cast to a
      // PackModule handed the next screen something that looked like a module
      // and had no `title` and no `blocks`, and the first read of `.title`
      // crashed the app to the error screen — throwing the user clean out of a
      // program they had paid for. Every other route into this screen passes
      // an id and lets it load the real thing; so does this one now.
      navigation.replace("PackModule", {
        moduleId: nextModuleId,
        packId,
      });
    }
  };

  if (loading || !gateReady || (module && !stepReady)) {
    return (
      <ScreenView style={{ backgroundColor: colors.background.canvas }}>
        <SchemeStatusBar />
        <View style={styles.centerFill}>
          <PipWaiting kind="loading" label="Loading content..." />
        </View>
      </ScreenView>
    );
  }

  // NOTHING LOADED, AND ALWAYS SOMETHING TO DO. This sits ahead of every other
  // empty branch on purpose: a failure has to be able to say so before the
  // screen falls through to a bare "Module not found."
  if (loadError) {
    const retryable = loadError === "load-failed";
    const copy =
      loadError === "no-module"
        ? {
            title: "We could not open this day",
            message:
              "Something went wrong on the way here. Go back and open the day again.",
          }
        : loadError === "not-found"
          ? {
              title: "This day is not here",
              message:
                "We could not find this day in your program. Go back and pick it from the program page.",
            }
          : {
              title: "We could not load this day",
              message:
                "Check your connection and try again. Your program and your progress are safe.",
            };

    return (
      <ScreenView style={{ backgroundColor: colors.background.canvas }}>
        <SchemeStatusBar />
        <View style={styles.centerFill}>
          <ErrorState
            title={copy.title}
            message={copy.message}
            // No Try again on the two cases a retry cannot fix. Offering a
            // button that is guaranteed to fail is worse than not offering one.
            onRetry={
              retryable ? () => setRetryToken((token) => token + 1) : undefined
            }
          />
          <Button
            label="Go back"
            variant={retryable ? "ghost" : "secondary"}
            fullWidth={false}
            onPress={() =>
              navigation.canGoBack()
                ? navigation.goBack()
                : navigateToHomeFallback()
            }
          />
        </View>
      </ScreenView>
    );
  }

  // Owned, but this day hasn't opened yet. NOT a purchase prompt — they have
  // already paid; the only thing between them and the content is the calendar.
  if (dayLocked) {
    const lockMessage = dayLockMessage(lockState);
    // A finished day gets the check; a day they still owe gets the hourglass.
    // Neither is a padlock: nothing is being withheld either way.
    const lockedIsDone = lockMessage.action === "leave" && !!lockState;

    return (
      <ScreenView style={{ backgroundColor: colors.background.canvas }}>
        <SchemeStatusBar />
        <View style={styles.lockedFill}>
          <Animated.View
            entering={staggerEntering(0, reduceMotion)}
            style={[
              styles.lockedGlyph,
              {
                backgroundColor: colors.surface.control,
                borderColor: colors.border.default,
              },
            ]}
          >
            <Icon
              name={lockedIsDone ? icons.success : icons.soon}
              size={size.iconLg}
              color={colors.text.secondary}
            />
          </Animated.View>

          <Animated.View
            entering={staggerEntering(1, reduceMotion)}
            style={styles.lockedCopy}
          >
            <Text variant="h2" color="primary" center>
              {lockMessage.title}
            </Text>
            <Text variant="body" color="secondary" center>
              {lockMessage.body}
            </Text>
          </Animated.View>

          <Animated.View
            entering={staggerEntering(2, reduceMotion)}
            style={styles.lockedAction}
          >
            <Button
              label={lockMessage.actionLabel}
              fullWidth={false}
              onPress={() => {
                if (
                  lockMessage.action === "catchUp" &&
                  lockState?.openModuleId
                ) {
                  // `replace`, not push: the locked day is not somewhere they
                  // should be able to swipe back into. And `moduleId`, not a
                  // stub module — same crash as the "next module" button.
                  navigation.replace("PackModule", {
                    moduleId: lockState.openModuleId,
                    packId,
                  });
                  return;
                }
                navigation.canGoBack()
                  ? navigation.goBack()
                  : navigateToHomeFallback();
              }}
            />
          </Animated.View>
        </View>
      </ScreenView>
    );
  }

  if (showSuccess) {
    // The day-done screen (DayDone: two beats, Pip on the sheet's edge). It
    // runs Pip's moment itself, so nothing else may fire one here.
    //
    // The goals check is a second beat, and only when there is something to
    // ask: goals we already hold that nobody has reported on. When the fetch in
    // handleComplete failed we hold none, and there is no log rather than an
    // error (DailyLog's own rule), so the screen stays at one beat.
    const openGoals =
      !hideDailyLog && !!goalsAfterModule?.some((g) => !g.report);
    return (
      <ScreenView style={{ backgroundColor: colors.action.primary }}>
        <DayDone
          heading={dayDoneTitle(module?.title)}
          furthest={furthestDay}
          day={module?.orderIndex ?? null}
          /* WHY THE DAY CLOSES ITSELF HERE.
             The arc continues but tomorrow is tomorrow, so there is no "next"
             button to offer. Saying nothing looked like the app running out
             of things to say, and the button we used to show instead led
             straight to a locked screen that told them today's work was still
             waiting. This is the honest version of that button. */
          closeLine={dayClose ? dayCloseLine(dayClose) : null}
          /* Tomorrow's day by its own title, under the close line (the words
             the TOMORROW card used to hold). */
          nextTitle={dayClose && nextDayTitle ? nextDayTitle : null}
          /* The day's work is done and they are already stopped here. Asking
             at the START of a module would delay the thing they opened the
             app to do, and after the LAST module this screen is replaced by
             the report, so the two never collide. */
          goalsSlot={
            openGoals
              ? ({ onAnswer }) => (
                  <DailyLog
                    packId={packId}
                    goals={goalsAfterModule}
                    layout="sheet"
                    onAnswer={onAnswer}
                  />
                )
              : null
          }
          /*
            THE EXIT IS NOT ALWAYS A SECOND CHOICE. On a day-gated pack there
            is usually no next module, so "back" was the only thing on the
            screen — drawn as a ghost, i.e. bare text with no button shape.
            The sole action on a screen has to look like an action. (DayDone
            draws it as the main button when it stands alone.)

            It also said "Dashboard", which is not a place in this app. The tab
            is called Home.
          */
          // Leaving a finished day is a good moment to ask for a store
          // rating. askForReviewSoon decides whether it is actually shown.
          onNext={
            nextModuleId
              ? () => {
                  handleNextModule();
                  askForReviewSoon();
                }
              : null
          }
          // Same no-dead-ends rule as everywhere else on this screen: if
          // there is no stack to go back to, go Home rather than nowhere.
          onHome={() => {
            if (navigation.canGoBack()) navigation.goBack();
            else navigateToHomeFallback();
            askForReviewSoon();
          }}
        />
      </ScreenView>
    );
  }

  const blocks = module?.blocks || [];

  /**
   * Is the current block an AI phone call? The same test the navigation uses
   * (`exposurePractice.type === PHONE_CALL_SIMULATION`), on the activity this
   * block started. Before the block has been opened there is no activity, so
   * it falls back to the hydrated block: the server copies the row's
   * `phoneCallData` into `configuration`, and only a phone call has an
   * `agentName` there.
   */
  const currentBlockIsPhoneCall = (() => {
    const block = blocks[currentBlockIndex];
    if (block?.type !== ContentBlockType.ACTIVITY) return false;
    const ref = block.content as ReferenceBlockContent;
    if (ref.activityType !== PracticeActivityContentType.EXPOSURE_PRACTICE) {
      return false;
    }
    const activityId = blockToActivityMap.get(block.id);
    const activity = activityId
      ? activities.find((a) => a.id === activityId)
      : undefined;
    if (activity?.exposurePractice) {
      return (
        activity.exposurePractice.type ===
        ExposurePracticeType.PHONE_CALL_SIMULATION
      );
    }
    return typeof ref.configuration?.agentName === "string";
  })();
  const currentBlock = blocks[currentBlockIndex];
  const isLastBlock = currentBlockIndex >= blocks.length - 1;
  const isFirstBlock = currentBlockIndex === 0;
  const totalBlocks = blocks.length || 1;

  if (!module) {
    return (
      <ScreenView style={{ backgroundColor: colors.background.canvas }}>
        <SchemeStatusBar />
        <View style={styles.centerFill}>
          {/* Last resort: no module and no recorded reason. Same retryable
              wording as a load failure, because "we don't know" and "the
              request failed" are indistinguishable from here. */}
          <ErrorState
            title="We could not load this day"
            message="Check your connection and try again. Your program and your progress are safe."
            onRetry={() => setRetryToken((token) => token + 1)}
          />
          <Button
            label="Go back"
            variant="ghost"
            fullWidth={false}
            onPress={() =>
              navigation.canGoBack()
                ? navigation.goBack()
                : navigateToHomeFallback()
            }
          />
        </View>
      </ScreenView>
    );
  }

  // Guarded: a module that arrives without a title must not crash the render.
  // The stub-object navigation that used to cause exactly that is gone, but the
  // read is one character from being a crash and the fallback costs nothing.
  // The line under the title already says "Day 7 of 7", so the title drops
  // its own "Day 7:" (founder, BB B16, 2026-11-05), the same as the day list.
  const moduleTitle =
    dayTitle((module.title ?? "").replace(/^Module \d+:\s*/, "")) ||
    "Today's module";
  // "Day 3 of 9" once we know the total; "Day 3" until then, so a slow or
  // failed count costs nothing. Every program's day number is its orderIndex.
  const modulePosition = arc
    ? `Day ${module.orderIndex} of ${arc.total}`
    : `Day ${module.orderIndex}`;
  const progressLabel =
    blocks.length === 0
      ? modulePosition
      : `${modulePosition} · Step ${currentBlockIndex + 1} of ${blocks.length}`;

  // Footer action button — mirrors the legacy Skip / Complete / Next logic.
  const isInteractiveBlock = INTERACTIVE_BLOCK_TYPES.has(
    currentBlock?.type as ContentBlockType,
  );
  const isCurrentBlockCompleted = completedInteractiveBlocks.has(
    currentBlock?.id || "",
  );

  // A quiz with an answer waiting takes the button over: "Check", then "Next"
  // to the following question. See util/packs/packFooter.
  const footerKind = packFooterKind({
    quizAction: quizFooter.action,
    quizBusy: quizFooter.busy,
    isInteractive: isInteractiveBlock,
    isCompleted: isCurrentBlockCompleted,
    isLastBlock,
  });
  const isQuizButton = footerKind === "quizCheck" || footerKind === "quizNext";

  const lessonParts = lessonPartsOf(currentBlock);
  const inLesson = lessonParts.length > 1;
  const morePartsAhead = inLesson && partIndex < lessonParts.length - 1;
  const stepList = dayStepList(blocks);

  let primaryLabel = morePartsAhead ? "Next part" : "Next";
  let primaryIcon: IconName = icons.play;
  let primaryVariant: "primary" | "secondary" = "primary";
  if (footerKind === "quizCheck") {
    primaryLabel = "Check";
    primaryIcon = icons.success;
  } else if (footerKind === "quizNext") {
    primaryIcon = icons.chevronRight;
  } else if (footerKind === "skip") {
    primaryLabel = "Skip";
    primaryIcon = icons.chevronRight;
    primaryVariant = "secondary";
  } else if (footerKind === "complete" && !morePartsAhead) {
    // "Finish the day" was cut to "Finish the..." on an iPhone SE.
    primaryLabel = "Finish";
    primaryIcon = icons.success;
  }

  // The frame this step sits in: the zone's height, what the zone says, and Pip
  // (components/Pack/dayStepFrame). A step with no entry there gets the slim frame.
  // A practice or log card that is already done shows Pip warm, with one nod.
  const stepFrame = dayStepFrame(currentBlock, moduleTitle, {
    completed: isCurrentBlockCompleted,
  });
  const sheets = (
    <>
      <DayStepsSheet
        visible={daySheetOpen}
        onClose={() => setDaySheetOpen(false)}
        steps={stepList}
        current={currentBlockIndex}
        minutes={module.estimatedDurationMin}
      />
      <ReadingSheet
        visible={readingSheetOpen}
        onClose={() => setReadingSheetOpen(false)}
        parts={lessonParts}
        current={partIndex}
        textSize={textSize}
        onTextSize={setTextSize}
        onPick={(i) => {
          setPartIndex(i);
          setReadingSheetOpen(false);
        }}
      />
      {/* Skip Confirmation Bottom Sheet */}
      <Sheet
        visible={showSkipConfirmation}
        onClose={() => setShowSkipConfirmation(false)}
      >
        <View style={styles.skipModalContainer}>
          <View
            style={[
              styles.skipModalIcon,
              { backgroundColor: colors.accentTint.warning },
            ]}
          >
            <Icon
              name={icons.warning}
              size={size.iconLg}
              color={colors.feedback.warningText}
            />
          </View>

          <Text variant="h2" center>
            Skipping this one?
          </Text>

          {/*
            ASK WHY — the answer changes what this means clinically.

            The Courage approach rate is completed / (completed + avoidance).
            With no answer the backend has to count EVERY skip as avoidance, so
            "I'm on a train" scored exactly like "that felt too frightening".
            These two buttons are the only thing that can tell them apart.

            Neither option is framed as failure, and there is no "Skip Anyway"
            any more: the question is what happened, not whether they should
            feel bad. "Not right now" is explicitly NOT counted against them.
          */}
          <Text variant="body" color="secondary" center>
            No problem. It just helps to know why, so your progress reflects
            what actually happened.
          </Text>

          {/*
            THE WORDING IS THE MECHANISM.

            The evidence on sensitive questions is specific: face-saving ANSWER
            OPTIONS work, reassuring preambles largely don't. So each option is
            written to be a comfortable thing to pick, with the justification
            built into it.

            "This one's too big a jump right now" replaced "It felt too hard".
            Same information, but it blames the TASK rather than the person —
            "too hard" asks someone to admit the thing they are most ashamed
            of, and would systematically under-report the single answer that
            matters most.

            Three options, not two, because a decline has three causes and only
            one of them is avoidance. Someone who has not been taught the
            technique yet is not retreating, and counting them as if they were
            penalises us for our own gap.
          */}
          <View style={styles.skipModalActions}>
            {/* A call they made in person, or said aloud, is the practice
                done another way. Not a decline: see skipSaidOutLoud. */}
            {currentBlockIsPhoneCall ? (
              <Button
                label="I said it out loud instead"
                onPress={skipSaidOutLoud}
              />
            ) : null}
            <Button
              label="Too big a jump right now"
              variant={currentBlockIsPhoneCall ? "secondary" : undefined}
              onPress={() => recordSkip(DeclineReason.MOTIVATION)}
            />
            <Button
              label="I'd need to be shown how first"
              variant="secondary"
              onPress={() => recordSkip(DeclineReason.CAPABILITY)}
            />
            <Button
              label="Today's not the day"
              variant="secondary"
              onPress={() => recordSkip(DeclineReason.OPPORTUNITY)}
            />
            <Button
              label="Go back"
              variant="ghost"
              onPress={() => setShowSkipConfirmation(false)}
            />
          </View>
        </View>
      </Sheet>
    </>
  );

  const DockView = DayIslandDock;
  return (
    <ScreenView style={{ backgroundColor: colors.action.primary }}>
      <DayFrame
        zone={stepFrame.zone}
        title={moduleTitle}
        meta={progressLabel}
        onBack={() => navigation.goBack()}
        bar={
          blocks.length > 0
            ? {
                count: totalBlocks,
                current: currentBlockIndex,
                fill: inLesson ? (partIndex + 1) / lessonParts.length : 1,
              }
            : null
        }
        headerText={stepFrame.headerText}
        zoneTitle={stepFrame.zoneTitle}
        zoneMeta={stepFrame.zoneMeta}
        pip={stepFrame.pip}
        pipFace={stepFrame.pipFace}
        pipReach={stepFrame.pipReach}
        // Pip's own moves for this step, once he has come up. The first Pip of the visit plays "day start" instead
        // (it replaces the start step's wave).
        onPipUp={(p) => {
          if (!dayStartPlayed.current) {
            dayStartPlayed.current = true;
            void p.play(momentFxNow("day-start"), MOMENT_SPOT["day-start"]);
            return;
          }
          void p.pip?.perform(stepFrame.pipUp);
        }}
        apiRef={frameApi}
        textDelay={stepFrame.textDelay}
        contentKey={currentBlock?.id || currentBlockIndex}
        scrollResetKey={`${currentBlockIndex}:${partIndex}`}
        overlays={sheets}
        dock={
          <DockView
            steps={
              blocks.length > 0
                ? {
                    badge: inLesson
                      ? `${partIndex + 1}/${lessonParts.length}`
                      : `${currentBlockIndex + 1}/${blocks.length}`,
                    accessibilityLabel: inLesson
                      ? "Text size and the parts of this lesson"
                      : "Today's steps",
                    onPress: () =>
                      inLesson ? setReadingSheetOpen(true) : setDaySheetOpen(true),
                  }
                : null
            }
            // No "Back" on the first step: the dock has no empty slot for it.
            onBack={!isFirstBlock || partIndex > 0 ? handleBack : null}
            label={primaryLabel}
            variant={primaryVariant}
            icon={primaryIcon}
            loading={isQuizButton ? quizFooter.busy : isCompleting}
            onPress={
              isQuizButton ? () => quizRef.current?.press() : handleFooterAction
            }
          />
        }
      >
        {blocks.length === 0 ? (
          <Text variant="body" color="secondary" center style={styles.emptyText}>
            No content available for this module.
          </Text>
        ) : (
          <ContentRenderer
            key={currentBlock?.id || currentBlockIndex}
            block={currentBlock}
            packId={packId}
            moduleId={module.id}
            isMandatory={module.isMandatory}
            isCompleted={completedInteractiveBlocks.has(currentBlock?.id || "")}
            onActivityCreated={handleActivityCreated}
            onFormCompleted={handleFormCompleted}
            onQuizCompleted={handleQuizCompleted}
            quizRef={quizRef}
            onQuizFooterChange={setQuizFooter}
            blockIndex={currentBlockIndex}
            textPart={partIndex}
            textSize={textSize}
            // A practice or log card may show the dock's "Skip" as a link in
            // its sheet (components/Pack/LaunchCard).
            dockAction={{ label: primaryLabel, onPress: handleFooterAction }}
          />
        )}
      </DayFrame>
    </ScreenView>
  );
};

/** A teach block's parts, or [] when it is not split (see util/packs/teachParts). */
function lessonPartsOf(block: { type: ContentBlockType; content: unknown } | undefined): TeachPart[] {
  if (!block || block.type !== ContentBlockType.TEXT) return [];
  const c = block.content as TextBlockContent;
  if (c.copy || (c.role && c.role !== "teach")) return [];
  const parts = teachParts(c.markdown);
  return parts.length > 1 ? parts : [];
}

const styles = StyleSheet.create({
  centerFill: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing["3xl"],
    gap: space.sectionGap,
  },
  // Day-locked state. Same centred fill, but composed as three groups
  // (glyph, copy, action) so the gaps say what belongs together.
  lockedFill: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: space.screenX,
    // Dead centre reads LOW on an otherwise empty screen. Reserving a little
    // more room below than above puts the group on the optical centre.
    paddingBottom: spacing["6xl"],
  },
  lockedGlyph: {
    width: size.control,
    height: size.control,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: borderWidth.hairline,
    marginBottom: space.sectionGap,
  },
  lockedCopy: {
    alignItems: "center",
    gap: spacing.sm,
    // Measure, not gutter: centred prose past ~320 gets hard to track back to
    // the start of the next line. The screen gutter stays screenX.
    maxWidth: 320,
  },
  lockedAction: {
    // A deliberate step between "what happened" and "what to do", bigger than
    // the gaps inside the copy group, so the button reads as a separate move.
    marginTop: spacing["3xl"],
  },
  emptyText: {
    marginTop: spacing["4xl"],
  },
  // Skip Confirmation Modal
  skipModalContainer: {
    alignItems: "center",
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  skipModalIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: spacing.lg,
  },
  skipModalTitle: {
    marginBottom: spacing.md,
  },
  skipModalDesc: {
    marginBottom: spacing.xl,
    lineHeight: 24,
  },
  skipModalActions: {
    width: "100%",
    gap: spacing.md,
    marginTop: spacing.xs,
  },
});

export default PackModuleScreen;
