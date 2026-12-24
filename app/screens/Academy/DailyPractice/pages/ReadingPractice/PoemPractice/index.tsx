import {
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Dimensions,
  StyleSheet,
  Text as RNText,
  View,
} from "react-native";

import DonePractice from "../../../components/DonePractice";


// Tools
import Metronome, {
  useMetronome,
} from "../../../../Library/TechniquePage/components/Metronome";
import { DAFTool, useDAF } from "../../../../Tools/DAF";
import { useToolGuardrails } from "../../../../../../hooks/useToolGuardrails";
import ToolConsentModal from "../../../../../../components/ToolConsentModal";
import ToolNudge from "../../../../../../components/ToolNudge";
import { VoiceHover } from "../../../../Tools/VoiceHover";
import { VoiceHoverConfigPanel } from "../../../../Tools/VoiceHover/VoiceHoverConfigPanel";
import SmartRecorder from "../StoryPractice/components/SmartRecorder"; // Reuse SmartRecorder
import RecorderTools from "../StoryPractice/components/RecorderTools";
import { ReadingStage } from "../shared/ReadingStage";
import HardModeToggle from "../../../components/HardModeToggle";
import FocusLamp from "../../../components/FocusLamp";

import { ToolType } from "../../../../../../api/tools/types";
import {
  radius,
  Page,
  Button,
  Text as DSText,
  Sheet,
  Spinner,
  useTheme,
  spacing,
  withAlpha,
} from "../../../../../../design-system";
import { readingPracticeAccents, readingTips } from "../data";

// API & Stores
import { getReadingPracticeByType } from "../../../../../../api/dailyPractice";
import {
  ReadingPractice,
  ReadingPracticeType,
} from "../../../../../../api/dailyPractice/types";
import {
  completePracticeActivity,
} from "../../../../../../api/practiceActivities";
import { PracticeActivityContentType } from "../../../../../../api/practiceActivities/types";
import { RecordingSourceType } from "../../../../../../api/recordings/types";
import { useMarkActivityStart } from "../../../../../../hooks/useMarkActivityStart";
import { useConfirmOnExit } from "../../../../../../hooks/useConfirmOnExit";
import { useRecordedVoice } from "../../../../../../hooks/useRecordedVoice";
import { useActivityStore } from "../../../../../../stores/activity";
import { useSessionStore } from "../../../../../../stores/session";
import { useUIStore } from "../../../../../../stores/ui";
import { useUserStore } from "../../../../../../stores/user";
import { toPascalCase } from "../../../../../../util/functions/strings";
import { track } from "../../../../../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../../../../../util/analytics/analyticsEvents";

import {
  RDPStackNavigationProp,
  RDPStackRouteProp,
} from "../../../../../../navigators/stacks/ExploreStack/DailyPracticeStack/ReadingPracticeStack/types";
import { useAppBackgrounded } from "../../../../../../hooks/useAppBackgrounded";
import { usePracticeToolShutdown } from "../../../../../../hooks/usePracticeToolShutdown";
import { goHome } from "../../../../../../util/functions/navigation";

const PoemPractice = () => {
  const navigation = useNavigation<RDPStackNavigationProp<"PoemPractice">>();
  const { colors } = useTheme();
  const accent = readingPracticeAccents.poem;
  const accentColor = colors.accent[accent];
  const onAccentColor = colors.accentOn[accent];
  const highlightColor = withAlpha(onAccentColor, 0.14);
  const { setTabBarVisible } = useUIStore();
  const { updateActivity, doesActivityExist } = useActivityStore();
  const { practiceSession } = useSessionStore();
  const { user } = useUserStore();
  const { voiceRecordingUri, setVoiceRecordingUri, submitVoiceRecording } =
    useRecordedVoice(user?.id);

  // --- State ---
  const [practiceComplete, setPracticeComplete] = useState(false);
  const [allPoems, setAllPoems] = useState<ReadingPractice[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [pages, setPages] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [hardMode, setHardMode] = useState(false);
  const canUseHardMode = (user?.fearedSounds?.length ?? 0) > 0;
  const route = useRoute<RDPStackRouteProp<"PoemPractice">>();
  const packContext = route.params?.packContext;
  const from = route.params?.from;

  const [currentActivityId, setCurrentActivityId] = useState<string | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);

  // Highlight Range
  const [highlightRange, setHighlightRange] = useState<[number, number]>([
    -1, 0,
  ]);

  // Tool State
  const [selectedPracticeTool, setSelectedPracticeTool] = useState("");
  const [activeToolSheet, setActiveToolSheet] = useState<string | null>(null);

  // VoiceHover Config State
  const [vhRate, setVhRate] = useState(1.0);
  const [vhPrePause, setVhPrePause] = useState(200);
  const [vhGap, setVhGap] = useState(100);
  const [vhIsPlaying, setVhIsPlaying] = useState(false);

  // Persistent Tool Hooks
  // Mute logic if tool is NOT selected
  // Pause the tools while the app is in the background. iOS silences app
  // audio on its own because UIBackgroundModes is not declared; Android does
  // not, so without this the metronome ticks on in a pocket there.
  const backgrounded = useAppBackgrounded();
  // Leaving the screen counts too. Backing out normally POPS this screen, and
  // the tool hooks release everything on unmount, but the mood-check entry point
  // routes to Home instead of popping, and the tab it lands on leaves this
  // screen mounted. Without this the tools played on over the Home screen.
  const isFocused = useIsFocused();
  const toolsIdle = backgrounded || !isFocused;
  const metronomeState = useMetronome(
    selectedPracticeTool !== ToolType.METRONOME || toolsIdle,
  );
  const dafState = useDAF(selectedPracticeTool !== ToolType.DAF || toolsIdle);

  // Stop every tool the moment practising stops — on submit, on blur, on
  // background. The screen stays mounted behind the Done screen, so nothing
  // else turns the metronome or DAF off. See the hook for the full reasoning.
  usePracticeToolShutdown({
    practiceComplete,
    backgrounded,
    inactive: !isFocused,
    metronome: metronomeState,
    daf: dafState,
    guide: { isPlaying: vhIsPlaying, setIsPlaying: setVhIsPlaying },
  });

  // Over-reliance guardrails: consent gate, usage tracking, activity-start nudge.
  // `consumeToolsUsed` feeds the completion payload.
  const {
    consumeToolsUsed,
    consentTool,
    requireConsent,
    acknowledgeConsent,
    toolNudge,
    nudgeVisible,
    handleNudgeTryWithout,
    handleNudgeDismiss,
    focusMode,
    toolsExpanded,
    setToolsExpanded,
  } = useToolGuardrails(currentActivityId, {
    [ToolType.DAF]: dafState.isDAFActive,
    [ToolType.METRONOME]: metronomeState.isPlaying,
    [ToolType.CHORUS]: vhIsPlaying,
  });

  // --- Effects ---
  // Hide Tab Bar
  useFocusEffect(
    useCallback(() => {
      setTabBarVisible(false);
      return () => {
        setTabBarVisible(true);
      };
    }, [setTabBarVisible]),
  );

  // --- Data Fetching ---
  useEffect(() => {
    const fetchAllPoems = async () => {
      try {
        setIsLoading(true);
        const recommendedId = (route.params as any)?.id;
        const p = await getReadingPracticeByType(
          ReadingPracticeType.POEM,
          hardMode,
          hardMode ? undefined : recommendedId,
        );
        setAllPoems(p);

        // If an ID is passed from recommendations, select it
        if (recommendedId && !hardMode) {
          const index = p.findIndex((poem) => poem.id === recommendedId);
          if (index !== -1) {
            setSelectedIndex(index);
          } else {
            console.warn(`[PoemPractice] Recommended ID ${recommendedId} not found in library. Defaulting to first item.`);
            setSelectedIndex(0);
          }
        } else {
          setSelectedIndex(0);
        }
      } catch (error: any) {
        console.error("❌ Error fetching poems:", error);
        if (error?.response?.status === 400) {
          setHardMode(false);
        }
      } finally {
        setIsLoading(false);
      }
    };
    fetchAllPoems();
  }, [hardMode]);

  useEffect(() => {
    const currentText = allPoems[selectedIndex]?.textContent || "";
    // Simple pagination split
    const paginated = currentText
      .split(/\n\s*\n/)
      .map((section) => section.trim())
      .filter((section) => section.length > 0);
    setPages(paginated);
    setCurrentPage(0);
  }, [selectedIndex, allPoems]);



  // --- Actions ---

  const onBackPress = () =>
    from === "MOOD_CHECK"
      ? goHome()
      : navigation.goBack();

  const toggleIndex = () => {
    if (allPoems && allPoems.length > 0) {
      setSelectedIndex((prevIndex) => (prevIndex + 1) % allPoems.length);
    }
  };

  const markActivityStart = useMarkActivityStart({
    contentType: PracticeActivityContentType.READING_PRACTICE,
    contentId: allPoems[selectedIndex]?.id,
    contentTitle: allPoems[selectedIndex]?.title,
    initialActivity: (route.params as any)?.practiceActivity,
    packContext,
    currentActivityId,
    setActivityId: setCurrentActivityId,
    onEarlyExit: () => setIsStarting(false),
    navigation,
    logTag: "PoemPractice",
  });

  const markActivityComplete = async (activityId: string) => {
    if ((!practiceSession && !packContext) || !doesActivityExist(activityId))
      return;

    const userId = user?.id; // Always use real ID if available
    if (!userId) {
      console.warn(">> PoemPractice: Missing userId, cannot complete activity");
      return;
    }

    const completedActivity = await completePracticeActivity({
      id: activityId,
      userId,
      packId: packContext?.packId,
      moduleId: packContext?.moduleId,
      toolsUsed: consumeToolsUsed(),
    });

    // Track activity completion
    track(ANALYTICS_EVENTS.ACTIVITY_COMPLETED, {
      activityId,
      contentType: PracticeActivityContentType.READING_PRACTICE,
      title: allPoems[selectedIndex]?.title,
      isPackContext: !!packContext?.packId
    });

    updateActivity(activityId, { ...completedActivity });
    useUserStore.getState().fetchUser();
  };

  const onDonePress = async () => {
    if (!currentActivityId) return;
    await markActivityComplete(currentActivityId);
    await submitVoiceRecording({
      recordingSource: RecordingSourceType.ACTIVITY,
      activityId: currentActivityId,
    });
    setPracticeComplete(true);

    if (packContext && navigation.canGoBack()) {
      navigation.goBack();
    } else if (packContext) {
      navigation.navigate("PackModule", {
        packId: packContext.packId,
        moduleId: packContext.moduleId,
        initialBlockIndex: packContext.blockIndex,
      });
    }
  };

  const isToolActive = (toolName: string) =>
    (toolName === ToolType.DAF &&
      selectedPracticeTool === toolName &&
      dafState.isDAFActive) ||
    (toolName === ToolType.CHORUS &&
      selectedPracticeTool === toolName &&
      vhIsPlaying) ||
    (toolName === ToolType.METRONOME &&
      selectedPracticeTool === toolName &&
      metronomeState.isPlaying);

  const stopTool = (toolName: string) => {
    if (toolName === ToolType.DAF && dafState.isDAFActive) {
      dafState.stopDAF();
    } else if (toolName === ToolType.METRONOME && metronomeState.isPlaying) {
      metronomeState.setIsPlaying(false);
    } else if (toolName === ToolType.CHORUS && vhIsPlaying) {
      setVhIsPlaying(false);
    }

    if (selectedPracticeTool === toolName) {
      setSelectedPracticeTool("");
    }
    setActiveToolSheet(null);
  };

  const proceedToolSelect = (toolName: string) => {
    if (selectedPracticeTool && selectedPracticeTool !== toolName) {
      stopTool(selectedPracticeTool);
    }

    setSelectedPracticeTool(toolName);
    setActiveToolSheet(toolName);
  };

  const handleToolSelect = (toolName: string) => {
    if (isToolActive(toolName)) {
      stopTool(toolName);
      return;
    }

    if (!requireConsent(toolName)) return;

    proceedToolSelect(toolName);
  };

  const runStart = async () => {
    setIsStarting(true);
    try {
      await markActivityStart();
    } catch (error) {
      console.error("❌ Error starting activity:", error);
    } finally {
      setIsStarting(false);
    }
  };

  // --- Scroll-driven page tracking (replaces the pager buttons) ---
  // All pages render in one continuous scroll; the "active" page is whichever has
  // scrolled up to the reading line. currentPage stays the recording/guide unit —
  // only HOW it's chosen changed, so the recording/highlight logic is untouched.
  const pageRefs = useRef<Array<View | null>>([]);
  const lastTrackY = useRef(-1);

  const trackActivePage = useCallback(() => {
    const valid = pageRefs.current
      .map((r, i) => ({ r, i }))
      .filter((x) => x.r) as Array<{ r: View; i: number }>;
    if (!valid.length) return;
    const line = Dimensions.get("window").height * 0.34;
    const tops: Record<number, number> = {};
    let remaining = valid.length;
    valid.forEach(({ r, i }) => {
      r.measureInWindow((_x, y) => {
        tops[i] = y;
        remaining -= 1;
        if (remaining === 0) {
          let active = 0;
          Object.keys(tops)
            .map(Number)
            .sort((a, b) => a - b)
            .forEach((idx) => {
              if (tops[idx] <= line) active = idx;
            });
          setCurrentPage(active);
        }
      });
    });
  }, [setCurrentPage]);

  const handleScrollY = useCallback(
    (y: number) => {
      // Recompute only every ~40px so we're not measuring on every bucketed tick.
      if (Math.abs(y - lastTrackY.current) < 40) return;
      lastTrackY.current = y;
      trackActivePage();
    },
    [trackActivePage],
  );

  // --- Render Helpers ---

  const renderHighlightedText = () => {
    const practiceText = pages[currentPage] || "";
    const [start, length] = highlightRange;
    if (start < 0 || length === 0) {
      return (
        <DSText variant="body" color={onAccentColor} style={styles.readingText}>
          {practiceText}
        </DSText>
      );
    }
    const before = practiceText.slice(0, start);
    const word = practiceText.slice(start, start + length);
    const after = practiceText.slice(start + length);

    return (
      <DSText variant="body" color={onAccentColor} style={styles.readingText}>
        {before}
        <RNText
          style={{
            backgroundColor: highlightColor,
            color: onAccentColor,
          }}
        >
          {word}
        </RNText>
        {after}
      </DSText>
    );
  };

  const renderToolSheetContent = () => {
    switch (activeToolSheet) {
      case ToolType.DAF:
        return (
          <DAFTool
            isDAFActive={dafState.isDAFActive}
            onToggleDAF={() => {
              void (async () => {
                if (dafState.isDAFActive) {
                  dafState.stopDAF();
                  return;
                }

                const started = await dafState.startDAF();
                if (started) {
                  setSelectedPracticeTool(ToolType.DAF);
                  setActiveToolSheet(null);
                }
              })();
            }}
            delayMs={dafState.delayMs}
            onDelayChange={dafState.setDelayMs}
            hasPermission={dafState.hasPermission}
            statusMessage={dafState.statusMessage}
            headsetConnected={dafState.headsetConnected}
            showHeadsetPrompt={dafState.showHeadsetPrompt}
            onDismissHeadsetPrompt={() => dafState.setShowHeadsetPrompt(false)}
            onRecheckHeadset={() => {
              void dafState.updateHeadsetStatus(true);
            }}
            accentColor={accentColor}
            onAccentColor={onAccentColor}
          />
        );
      case ToolType.METRONOME:
        return (
          <Metronome
            isPlaying={metronomeState.isPlaying}
            onTogglePlay={(val) => {
              metronomeState.setIsPlaying(val);
              if (val) {
                setSelectedPracticeTool(ToolType.METRONOME);
                setActiveToolSheet(null);
              }
            }}
            speed={metronomeState.speed}
            onSpeedChange={(val) => metronomeState.setSpeed(val)}
            accentColor={accentColor}
            onAccentColor={onAccentColor}
          />
        );
      case ToolType.CHORUS:
        return (
          <VoiceHoverConfigPanel
            baseRate={vhRate}
            setBaseRate={setVhRate}
            prePause={vhPrePause}
            setPrePause={setVhPrePause}
            gapBetweenChunks={vhGap}
            setGapBetweenChunks={setVhGap}
            isSpeaking={vhIsPlaying}
            accentColor={accentColor}
            onAccentColor={onAccentColor}
            onToggleSpeech={() => {
              const nextIsPlaying = !vhIsPlaying;
              setVhIsPlaying(nextIsPlaying);
              if (nextIsPlaying) {
                setSelectedPracticeTool(ToolType.CHORUS);
                setActiveToolSheet(null);
              }
            }}
          />
        );
      default:
        return null;
    }
  };
 // Ultra-compact clearance, allows slight overlap with dock for tight feel

  // --- Confirm-on-exit: prompt to save/discard if leaving mid-practice ---
  const { exitSheet } = useConfirmOnExit({
    navigation,
    activityId: currentActivityId,
    isCompleted: practiceComplete,
    onSave: onDonePress,
    work: { name: "recording", done: !!voiceRecordingUri },
    family: "Reading",
    from,
    packContext,
    accentColor,
    onAccentColor,
  });

  // --- View: Done Practice ---
  if (practiceComplete) {
    return (
      <DonePractice
        activityId={currentActivityId ?? undefined}
        contentType={PracticeActivityContentType.READING_PRACTICE}
        practiceName="poem practice"
        accentColor={accentColor}
        onAccentColor={onAccentColor}
        onDone={
          packContext
            ? () =>
              navigation.navigate("PackModule", {
                packId: packContext.packId,
                moduleId: packContext.moduleId,
                initialBlockIndex: packContext.blockIndex,
              })
            : undefined
        }
        from={from}
      />
    );
  }

  // --- View: Pre-Practice (Tips) ---
  if (!currentActivityId) {
    return (
      <Page
        title="Poem Practice"
        description="Find your rhythm and express emotion through the art of poetry."
        onBack={onBackPress}
        background={<FocusLamp focus={hardMode} />}
        footer={
          <Button
            label="Start practice"
            onPress={() => runStart()}
            loading={isStarting || isLoading}
            disabled={isStarting || isLoading}
            style={isStarting || isLoading ? undefined : { backgroundColor: accentColor }}
          />
        }
      >
        {nudgeVisible && toolNudge && (
          <ToolNudge
            directive={toolNudge}
            onTryWithout={() => handleNudgeTryWithout(runStart)}
            onDismiss={handleNudgeDismiss}
          />
        )}

        <HardModeToggle
          value={hardMode}
          onValueChange={setHardMode}
          canUseHardMode={canUseHardMode}
          accent={accent}
        />

        {/* Tips — a dot timeline on the dark canvas. */}
        <View>
          <DSText variant="h3" color="primary" style={styles.tipsHeading}>Tips</DSText>
          {readingTips.poem.map((tip, index, arr) => (
            <View key={index} style={styles.tipRow}>
              <View style={styles.tipTrack}>
                <View style={[styles.tipDot, { backgroundColor: accentColor }]} />
                {index !== arr.length - 1 && (
                  <View style={[styles.tipLine, { backgroundColor: colors.border.default }]} />
                )}
              </View>
              <DSText variant="body" color="secondary" style={styles.tipText}>
                {tip}
              </DSText>
            </View>
          ))}
        </View>
      </Page>
    );
  }

  // --- View: Active Practice — the shared "Clean Focus" reading stage (logic intact). ---
  return (
    <>
      <ReadingStage
        title="Poem Practice"
        onBack={onBackPress}
        category="POEM"
        align="top"
        accent={accentColor}
        onAccent={onAccentColor}
        onNext={toggleIndex}
        onScrollY={handleScrollY}
        focus={{
          active: hardMode,
          canUse: canUseHardMode,
          onToggle: setHardMode,
        }}
        dock={
          <SmartRecorder
            suspended={!isFocused}
            onRecorded={setVoiceRecordingUri}
            onToggle={toggleIndex}
            prevRecordingUri={voiceRecordingUri || undefined}
            onSubmit={async () => {
              setIsLoading(true);
              try {
                await onDonePress();
              } finally {
                setIsLoading(false);
              }
            }}
            onDiscard={() => setVoiceRecordingUri(null)}
            accentColor={accentColor}
            onAccentColor={onAccentColor}
            renderTools={() => (
              <RecorderTools
                activeToolId={selectedPracticeTool}
                isDafActive={dafState.isDAFActive}
                isGuideActive={vhIsPlaying}
                isTempoActive={metronomeState.isPlaying}
                onSelect={handleToolSelect}
                focusMode={focusMode}
                expanded={toolsExpanded}
                onExpand={() => setToolsExpanded(true)}
                accentColor={accentColor}
                onAccentColor={onAccentColor}
              />
            )}
          />
        }
      >
        <View style={styles.readingBlock}>
          <View style={styles.metaHead}>
            <DSText variant="h2" color={onAccentColor} center>
              {allPoems[selectedIndex]?.title}
            </DSText>
            <DSText variant="bodySm" color={withAlpha(onAccentColor, 0.68)} center>
              — {allPoems[selectedIndex]?.author} · Level{" "}
              {toPascalCase(allPoems[selectedIndex]?.difficulty)}
            </DSText>
          </View>

          {/* VoiceHover drives the highlight; the component itself is hidden. */}
          {selectedPracticeTool === ToolType.CHORUS && (
            <View style={{ height: 0, overflow: "hidden" }}>
              <VoiceHover
                text={pages[currentPage] || ""}
                onHighlightChange={(s, l) => setHighlightRange([s, l])}
                rate={vhRate}
                prePause={vhPrePause}
                gap={vhGap}
                isPlaying={vhIsPlaying}
                onComplete={() => setVhIsPlaying(false)}
              />
            </View>
          )}

          {/* Every page in one continuous scroll; the active page is lit + gets the
              read-along highlight, the rest are dimmed. Scrolling one to the reading
              line makes it active (see handleScrollY). A spinner covers the content
              load, and an end marker closes the passage. */}
          {pages.length === 0 ? (
            <View style={styles.loadingWrap}>
              <Spinner color={onAccentColor} />
            </View>
          ) : (
            <>
              {pages.map((pageText, i) => (
                <View
                  key={i}
                  ref={(el) => {
                    pageRefs.current[i] = el;
                  }}
                >
                  {i === currentPage ? (
                    renderHighlightedText()
                  ) : (
                    <DSText variant="body" color={onAccentColor} style={styles.readingText}>
                      {pageText}
                    </DSText>
                  )}
                </View>
              ))}
              <View style={styles.endMark}>
                <View
                  style={[styles.endRule, { backgroundColor: withAlpha(onAccentColor, 0.28) }]}
                />
                <DSText
                  variant="label"
                  color={withAlpha(onAccentColor, 0.55)}
                  style={styles.endText}
                >
                  THE END
                </DSText>
                <View
                  style={[styles.endRule, { backgroundColor: withAlpha(onAccentColor, 0.28) }]}
                />
              </View>
            </>
          )}
        </View>
      </ReadingStage>

      {/* Detail Sheet for Tools */}
      <Sheet visible={!!activeToolSheet} onClose={() => setActiveToolSheet(null)}>
        <DSText variant="h2" center style={styles.sheetTitle}>
          {activeToolSheet === ToolType.CHORUS
            ? "Guide Settings"
            : `${activeToolSheet} Settings`}
        </DSText>
        {renderToolSheetContent()}
      </Sheet>

      <ToolConsentModal
        visible={consentTool !== null}
        tool={consentTool}
        onAcknowledge={() => acknowledgeConsent(proceedToolSelect)}
        accentColor={accentColor}
        onAccentColor={onAccentColor}
      />

      {exitSheet}
    </>
  );
};

export default PoemPractice;

const styles = StyleSheet.create({
  readingBlock: {
    width: "100%",
    gap: spacing["2xl"],
  },
  metaHead: {
    alignItems: "center",
    gap: spacing.xs,
  },

  // Reading Mode Styles
  readingText: {
    lineHeight: 32, // More breathability
    fontSize: 18,
  },
  loadingWrap: {
    paddingVertical: spacing["5xl"],
    alignItems: "center",
  },
  endMark: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    marginTop: spacing["2xl"],
  },
  endRule: {
    height: 1,
    width: 40,
  },
  endText: {
    letterSpacing: 3,
  },

  // Action Dock
  // Sheet (renders on the shared DS Sheet's dark surface)
  sheetTitle: {
    marginBottom: spacing.xl,
  },
  // Pre-practice tips (dark)
  tipsHeading: {
    marginBottom: spacing.lg,
  },
  tipRow: {
    flexDirection: "row",
  },
  tipTrack: {
    alignItems: "center",
    width: 20,
    marginRight: spacing.lg,
  },
  tipDot: {
    width: 10,
    height: 10,
    borderRadius: radius.full,
    marginTop: 7,
  },
  tipLine: {
    width: 2,
    flex: 1,
    marginTop: 4,
    marginBottom: -4,
  },
  tipText: {
    flex: 1,
    paddingBottom: spacing["2xl"],
    lineHeight: 24,
  },
});
