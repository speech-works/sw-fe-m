import {
  useIsFocused,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useState, useRef, useCallback } from "react";
import {
  Dimensions,
  StyleSheet,
  Text as RNText,
  View,
} from "react-native";

import DonePractice from "../../../components/DonePractice";
import { PracticeActivityContentType } from "../../../../../../api/practiceActivities/types";


// Tools
import Metronome, {
  useMetronome,
} from "../../../../Library/TechniquePage/components/Metronome"; // Updated import
import { DAFTool, useDAF } from "../../../../Tools/DAF"; // Updated import
import { VoiceHover } from "../../../../Tools/VoiceHover";
import { VoiceHoverConfigPanel } from "../../../../Tools/VoiceHover/VoiceHoverConfigPanel";
import SmartRecorder from "../StoryPractice/components/SmartRecorder";
import RecorderTools from "../StoryPractice/components/RecorderTools";
import { ReadingStage } from "./ReadingStage";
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

import { useReadingPracticeBase } from "./useReadingPracticeBase";
import { ReadingPracticeType } from "../../../../../../api/dailyPractice/types";
import type { ReadingAccent } from "../data";
import { useToolGuardrails } from "../../../../../../hooks/useToolGuardrails";
import ToolConsentModal from "../../../../../../components/ToolConsentModal";
import ToolNudge from "../../../../../../components/ToolNudge";
import { useConfirmOnExit } from "../../../../../../hooks/useConfirmOnExit";

import {
  RDPStackNavigationProp,
  RDPStackRouteProp,
} from "../../../../../../navigators/stacks/ExploreStack/DailyPracticeStack/ReadingPracticeStack/types";
import { useAppBackgrounded } from "../../../../../../hooks/useAppBackgrounded";
import { usePracticeToolShutdown } from "../../../../../../hooks/usePracticeToolShutdown";

/**
 * The long-form reading screen, shared by STORY and SPEECH.
 *
 * Both read a multi-paragraph passage one page at a time with the same tools,
 * recorder, guardrails and exit flow; the only things that differ are the
 * content type they fetch and the words on the chrome. Rather than copy 650
 * lines to add the speech shelf, the screen takes those differences as config.
 */
export interface ProsePracticeConfig {
  /** Which library shelf this screen reads from. */
  type: ReadingPracticeType;
  /** This screen's route name, for typed navigation and route params. */
  screen: "StoryPractice" | "SpeechPractice";
  accent: ReadingAccent;
  /** Screen chrome. */
  title: string;
  description: string;
  /** The eyebrow above the passage, e.g. "STORY". */
  category: string;
  /** Reads as "...finished your <practiceName>". */
  practiceName: string;
  tips: readonly string[];
  /**
   * Closing marker under the passage. A story ends with "THE END"; a speech
   * excerpt does not end, so it says where it came from instead.
   */
  endMark: string;
  logTag: string;
}

const ProsePracticeScreen = ({ config }: { config: ProsePracticeConfig }) => {
  const { state: baseState, actions } = useReadingPracticeBase({
    type: config.type,
    logTag: config.logTag,
    withPagination: true,
    preferGoBackOnDone: true,
  });
  const state = { ...baseState, currentStory: baseState.currentItem };
  /**
   * The shelf loaded, and there is nothing on it.
   *
   * Distinct from `isLoading`, which only covers the fetch being in flight.
   * Guarding on `isLoading` alone re-enables "Start Practice" the moment an
   * EMPTY response arrives, and starting with no item calls through with an
   * undefined contentId — which fails inside useMarkActivityStart with a
   * console error and no visible feedback at all. STORY never hit this because
   * that shelf is never empty; SPEECH can be, on a database seeded before the
   * type existed.
   */
  const isEmpty = !baseState.isLoading && baseState.items.length === 0;
  const { colors } = useTheme();
  const accent = config.accent;
  const accentColor = colors.accent[accent];
  const onAccentColor = colors.accentOn[accent];
  const highlightColor = withAlpha(onAccentColor, 0.14);
  /* State Destructuring */
  const {
    practiceComplete,
    currentStory,
    pages,
    currentPage,
    highlightRange,
    currentActivityId,
    isStarting,
    selectedPracticeTool,
    activeToolSheet,
    voiceRecordingUri,
    hasHydrated,
    isLoading,
    hardMode,
    canUseHardMode,
  } = state;

  const route = useRoute<RDPStackRouteProp<typeof config.screen>>();
  const { packContext, from } = route.params || {};
  const navigation = useNavigation<RDPStackNavigationProp<typeof config.screen>>();

  // --- VoiceHover Config State ---
  const [vhRate, setVhRate] = useState(1.0);
  const [vhPrePause, setVhPrePause] = useState(200);
  const [vhGap, setVhGap] = useState(100);
  const [vhIsPlaying, setVhIsPlaying] = useState(false);

  // --- Persistent Tool State (Hooks) ---
  // Mute logic if tool is NOT selected. If selected, logic runs regardless of sheet visibility.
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
  const {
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

  // --- Confirm-on-exit: prompt to save/discard if leaving mid-practice ---
  const { exitSheet } = useConfirmOnExit({
    navigation,
    activityId: currentActivityId,
    isCompleted: practiceComplete,
    onSave: actions.onDonePress,
    work: { name: "recording", done: !!voiceRecordingUri },
    family: "Reading",
    from,
    packContext,
    accentColor,
    onAccentColor,
  });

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
          actions.setCurrentPage(active);
        }
      });
    });
  }, [actions]);

  const handleScrollY = useCallback(
    (y: number) => {
      // Recompute only every ~40px so we're not measuring on every bucketed tick.
      if (Math.abs(y - lastTrackY.current) < 40) return;
      lastTrackY.current = y;
      trackActivePage();
    },
    [trackActivePage],
  );

  // --- Rendering Helpers ---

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
      actions.setSelectedPracticeTool("");
    }
    actions.setActiveToolSheet(null);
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
                  actions.setSelectedPracticeTool(ToolType.DAF);
                  actions.setActiveToolSheet(null);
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
                actions.setSelectedPracticeTool(ToolType.METRONOME);
                actions.setActiveToolSheet(null);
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
                actions.setSelectedPracticeTool(ToolType.CHORUS);
                actions.setActiveToolSheet(null);
              }
            }}
          />
        );
      default:
        return null;
    }
  };

  const proceedToolSelect = (toolName: string) => {
    if (selectedPracticeTool && selectedPracticeTool !== toolName) {
      stopTool(selectedPracticeTool);
    }

    actions.setSelectedPracticeTool(toolName);
    actions.setActiveToolSheet(toolName);
  };

  const handleToolSelect = (toolName: string) => {
    if (isToolActive(toolName)) {
      stopTool(toolName);
      return;
    }

    // First-time educational consent gate for monitored fluency aids.
    if (!requireConsent(toolName)) return;

    proceedToolSelect(toolName);
  };

  const runStart = async () => {
    actions.setIsStarting(true);
    try {
      await actions.markActivityStart();
    } catch (error) {
      console.error(`[${config.logTag}] ❌ Error in markActivityStart:`, error);
    } finally {
      actions.setIsStarting(false);
    }
  };

  // --- Main Render ---

  if (practiceComplete) {
    return (
      <DonePractice
        activityId={currentActivityId ?? undefined}
        contentType={PracticeActivityContentType.READING_PRACTICE}
        practiceName={config.practiceName}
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

  // Pre-Practice (Tips) View
  if (!currentActivityId) {
    return (
      <Page
        title={config.title}
        description={config.description}
        background={<FocusLamp focus={hardMode} />}
        onBack={() =>
          from === "MOOD_CHECK"
            ? navigation.navigate("Root" as any, { screen: "HOME" })
            : actions.onBackPress()
        }
        footer={
          <Button
            label={isEmpty ? "Nothing to read yet" : "Start practice"}
            onPress={() => runStart()}
            loading={isStarting || isLoading || !hasHydrated}
            disabled={isStarting || !hasHydrated || isLoading || isEmpty}
            style={
              isStarting || !hasHydrated || isLoading || isEmpty
                ? undefined
                : { backgroundColor: accentColor }
            }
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

        {isEmpty && (
          <View style={styles.emptyNote}>
            <DSText variant="body" color="secondary">
              {hardMode
                ? "No passages here match your feared sounds yet. Turn off Focus to see the rest."
                : "This shelf has no passages yet. Please check back after the next update."}
            </DSText>
          </View>
        )}

        <HardModeToggle
          value={hardMode}
          onValueChange={actions.setHardMode}
          canUseHardMode={canUseHardMode}
          accent={accent}
        />

        {/* Tips — a dot timeline on the dark canvas. */}
        <View>
          <DSText variant="h3" color="primary" style={styles.tipsHeading}>Tips</DSText>
          {config.tips.map((tip, index, arr) => (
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

  // Calculate dynamic bottom padding based on recorder state
  // Idle: ~60px dock + spacing -> 120px safe
  // Expanded: ~80px wave + 100px controls + spacing -> 300px safe
  // We can't easily access internal VoiceRecorder mode, but we know if we have a URI it shows "Finish".
  // Actually, VoiceRecorder expands when we interact.
  // The safest bet is: Always ample padding, OR if we want to be fancy, just use a large padding (350) which is safe for max expansion.
  // Given the "Immersive" goal, having extra scroll space at bottom is fine. // Ultra-compact clearance, allows slight overlap with dock for tight feel

  // Active Practice View — the shared "Clean Focus" reading stage (logic intact).
  return (
    <>
      <ReadingStage
        title={config.title}
        onBack={() =>
          from === "MOOD_CHECK"
            ? navigation.navigate("Root" as any, { screen: "HOME" })
            : actions.onBackPress()
        }
        category={config.category}
        align="top"
        accent={accentColor}
        onAccent={onAccentColor}
        onNext={actions.toggleIndex}
        onScrollY={handleScrollY}
        focus={{
          active: hardMode,
          canUse: canUseHardMode,
          onToggle: actions.setHardMode,
        }}
        dock={
          <SmartRecorder
            suspended={!isFocused}
            onRecorded={actions.setVoiceRecordingUri}
            onToggle={actions.toggleIndex}
            prevRecordingUri={voiceRecordingUri || undefined}
            onSubmit={async () => {
              actions.setIsLoading(true);
              try {
                await actions.onDonePress();
              } finally {
                actions.setIsLoading(false);
              }
            }}
            onDiscard={() => {
              actions.setVoiceRecordingUri(null);
            }}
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
              {currentStory?.title}
            </DSText>
            <DSText variant="bodySm" color={withAlpha(onAccentColor, 0.68)} center>
              — {currentStory?.author}
            </DSText>
          </View>

          {/* VoiceHover drives the highlight; the component itself is hidden. */}
          {selectedPracticeTool === ToolType.CHORUS && (
            <View style={{ height: 0, overflow: "hidden" }}>
              <VoiceHover
                text={pages[currentPage] || ""}
                onHighlightChange={(s, l) => actions.setHighlightRange([s, l])}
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
                  {config.endMark}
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
      <Sheet visible={!!activeToolSheet} onClose={() => actions.setActiveToolSheet(null)}>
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

export default ProsePracticeScreen;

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
  emptyNote: {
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
