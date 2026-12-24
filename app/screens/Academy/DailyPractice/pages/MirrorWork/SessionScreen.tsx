// Scheme-locked dark — camera surface (wrapped in ForceDark at the navigator).
// Hardcoded HUD/chrome colors here are intentional; do not theme-migrate them.
import React, { useEffect, useState, useRef, useCallback } from 'react';
// MirrorWork's overlays are ForceDark-locked (they sit over a live camera
// feed, which has no scheme), so the dark role set is the CORRECT static
// source here — same precedent as UpsellModal's `elevationDark`. The state
// hues below are still raw: their values are tied to the clinical weight
// table and are not mine to reassign.
import { darkColors as c } from "../../../../../design-system/semantic/dark";
import { Button, Text as DSText, spacing, size, withAlpha, radius } from "../../../../../design-system";
import {
  View, Text, TouchableOpacity, StyleSheet, SafeAreaView,
  Platform, StatusBar, Linking,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { useFaceDetectionV2 } from './hooks/useFaceDetectionV2';
import { useMirrorSession } from './hooks/useMirrorSession';
import { useSpeechDetection } from './hooks/useSpeechDetection';
import { AwarenessOverlay } from './components/AwarenessOverlay';
import { FaceFrameGuard } from './components/FaceFrameGuard';
import { FacialOutlines } from './components/FacialOutlines';
import { FaceGuide } from './components/FaceGuide';
import { CognitivePromptCard } from './components/CognitivePromptCard';
import { CalibrationOverlay } from './components/CalibrationOverlay';
import { DetectionHUD } from './components/DetectionHUD';
import { MirrorWorkCognitivePrompt } from './types';
import { useConfirmOnExit } from '../../../../../hooks/useConfirmOnExit';
import { wasMirrorWorkCompleted } from './util/mirrorCompletionGuard';
import PromptBottomSheet from '../../../../../components/PromptBottomSheet';

const CALIBRATION_DURATION_S = 15;

/** The mirror cannot start: why, and a way out. */
const NoCamera: React.FC<{ message: string; onBack: () => void; onSettings?: () => void }> = ({
  message,
  onBack,
  onSettings,
}) => (
  <View style={styles.noCamera}>
    <Icon name="camera-outline" size={48} color={c.text.accent} />
    <DSText variant="h2" color={c.text.primary} center style={styles.noCameraText}>
      {message}
    </DSText>
    {onSettings ? <Button label="Open settings" onPress={onSettings} /> : null}
    <Button label="Go back" variant={onSettings ? "secondary" : "primary"} onPress={onBack} />
  </View>
);

export const SessionScreen: React.FC = () => {
  useKeepAwake();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const prompts: MirrorWorkCognitivePrompt[] = route.params?.prompts || [
    { id: '1', category: 'Testing', text: 'If you could talk to your younger self, what would you say?' }
  ];
  const practiceActivityId: string | undefined = route.params?.practiceActivityId;
  const packContext = route.params?.packContext;
  // A program day's own question for the writing screen; passed straight on.
  const dayCopy = route.params?.dayCopy;

  const device = useCameraDevice('front');
  const { hasPermission, requestPermission } = useCameraPermission();
  const [permissionAsked, setPermissionAsked] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [viewSize, setViewSize] = useState<{ width: number; height: number } | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [calibrationStarted, setCalibrationStarted] = useState(false);
  // Dev-only detection HUD (live blendshape values vs thresholds).
  const [showHUD, setShowHUD] = useState(false);
  // In-app "End session?" confirmation (replaces the native Alert).
  const [showEndPrompt, setShowEndPrompt] = useState(false);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const speech = useSpeechDetection();
  const { state: detectionState, frameProcessor, retryCalibration } = useFaceDetectionV2(
    isCameraActive,
    isMuted ? () => true : speech.isSilent,
    calibrationStarted,
    showHUD,
  );

  const session = useMirrorSession({ prompts });

  // IMPORTANT: All useCallback hooks must be declared BEFORE any conditional returns
  // to avoid a rules-of-hooks violation. (Previously handleReadyToCalibrate was
  // declared after early returns, which crashed when permission/device state flipped.)

  const handleReadyToCalibrate = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCalibrationStarted(true);
  }, []);

  const handleRetryCalibration = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    retryCalibration();
    setCalibrationStarted(false);
    // Re-arm calibration on next tick so the useEffect re-fires
    setTimeout(() => {
      setCalibrationStarted(true);
    }, 50);
  }, [retryCalibration]);

  const handleMuteToggle = useCallback(() => {
    setIsMuted(prev => {
      const nextMuted = !prev;
      if (nextMuted) speech.stopListening();
      else speech.startListening();
      return nextMuted;
    });
  }, [speech]);

  const goToReflection = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsCameraActive(false);
    speech.stopListening();
    session.endSession();
    const scores = session.getAwarenessScores();
    navigation.navigate('MirrorWorkReflection', {
      scores,
      promptsAttempted: session.currentPromptIndex + 1,
      nudgeMode: session.nudgeMode,
      sessionDurationSeconds: elapsedSeconds,
      signalCounts: session.signalCounts,
      practiceActivityId,
      weightTableVersion: session.weightTableVersion,
      packContext,
      dayCopy,
    });
  }, [elapsedSeconds, session, speech, navigation, practiceActivityId, packContext, dayCopy]);

  const handleEndSession = useCallback(() => setShowEndPrompt(true), []);

  // Confirm-on-exit: backing out mid-session prompts to save (continue to the
  // reflection/summary) or discard. Skips once the activity has been completed
  // (read live via the getter — the module flag does not re-render this screen).
  const { exitSheet } = useConfirmOnExit({
    navigation,
    // Without a camera nothing has started, so there is nothing to save.
    activityId:
      hasPermission && device && !detectionState.detectionUnavailable
        ? practiceActivityId
        : null,
    isCompleted: () => wasMirrorWorkCompleted(practiceActivityId),
    onSave: goToReflection,
    family: 'Cognitive',
    packContext,
  });

  // ── Permissions ──
  useEffect(() => {
    // The message waits until the phone's own question has been answered.
    if (!hasPermission) void requestPermission().finally(() => setPermissionAsked(true));
  }, [hasPermission, requestPermission]);

  // ── Start session when camera + permissions ready ──
  //
  // Latched on a ref, NOT on `!session.isSessionActive`. Gating on the negation
  // meant ending the session re-armed the very effect that starts it:
  // goToReflection() calls endSession() (isSessionActive true -> false) and then
  // navigates to MirrorWorkReflection, which is a SIBLING screen in this stack,
  // so SessionScreen stays mounted. The effect re-ran, saw its condition true
  // again, and restarted the session — turning the front camera back on,
  // restarting speech recognition (OS mic indicator lit) and re-arming the
  // frame processor and 1s timer, all while the user sat on the reflection
  // screen reading their results. The scores were unaffected (read before the
  // re-render); the cost was battery, and a camera and microphone running
  // unannounced during a session about being watched.
  //
  // Do NOT "fix" this by adding `session`/`speech` to the deps — they are new
  // identities every render, which would run this on every render instead.
  const sessionStartedRef = useRef(false);
  useEffect(() => {
    if (hasPermission && device && !sessionStartedRef.current) {
      sessionStartedRef.current = true;
      session.startSession();
      setIsCameraActive(true);
      speech.startListening();
    }
  }, [hasPermission, device]);

  // ── Haptic on calibration complete ──
  const prevIsCalibrating = useRef(true);
  useEffect(() => {
    if (prevIsCalibrating.current && !detectionState.isCalibrating) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    prevIsCalibrating.current = detectionState.isCalibrating;
  }, [detectionState.isCalibrating]);

  // ── Session timer ──
  useEffect(() => {
    if (session.isSessionActive) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [session.isSessionActive]);

  // ── Signal recording ──
  useEffect(() => {
    if (detectionState.newSignals.length > 0) {
      session.recordNewSignals(detectionState.newSignals);
    }
  }, [detectionState.newSignals, session.recordNewSignals]);

  useEffect(() => {
    session.recordActiveSignals(detectionState.activeSignals);
  }, [detectionState.activeSignals, session.recordActiveSignals]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // ── Early returns (all hooks are declared above) ──

  if (!hasPermission) {
    return (
      <View style={styles.centerContainer}>
        {permissionAsked ? (
          <NoCamera
            message="Mirror Work needs your camera."
            onSettings={() => void Linking.openSettings()}
            onBack={() => navigation.goBack()}
          />
        ) : null}
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.centerContainer}>
        <NoCamera message="No front camera found." onBack={() => navigation.goBack()} />
      </View>
    );
  }

  // Detection unavailable = build missing the native frame processor.
  //
  // This branch is NOT `__DEV__` gated, unlike every other debug affordance on
  // this screen, because it is a real error state a shipped build can reach.
  // That means whatever it says is user-facing copy, and it used to say
  // "Run `expo run:ios` on a physical device to enable it." Showing a shell
  // command to a customer is bad on its own, and App Review reads it as an
  // unfinished build (Guideline 2.1). The developer detail belongs in the log,
  // where it is still there when someone needs it.
  if (detectionState.detectionUnavailable) {
    if (__DEV__) {
      console.warn(
        '[MirrorWork] Face detection unavailable: the native frame processor is ' +
        'missing from this build. Rebuild with `expo run:ios` on a physical device.',
      );
    }
    return (
      <View style={styles.centerContainer}>
        <NoCamera
          message={"Mirror Work isn't available on this device right now.\nEverything else in your practice still works."}
          onBack={() => navigation.goBack()}
        />
      </View>
    );
  }

  const isCalibrating = detectionState.isCalibrating;
  const isPreCalibration = !calibrationStarted;

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setViewSize({ width, height });
      }}
    >
      <StatusBar barStyle="light-content" />

      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isCameraActive}
        frameProcessor={frameProcessor}
        // Platform-split, and it has to stay that way. MediaPipe's iOS
        // MPImage(pixelBuffer:) accepts kCVPixelFormatType_32BGRA and nothing
        // else, which is what VisionCamera's "rgb" asks the camera for; "yuv"
        // makes every frame throw inside the plugin and return null. Android is
        // the mirror image: "yuv" gives the YUV_420_888 three-plane image that
        // ExpoFaceLandmarkerPlugin.kt converts by hand, and "rgb" would hand it
        // a single-plane RGBA_8888 image that its planes[1]/planes[2] reads
        // cannot survive.
        pixelFormat={Platform.OS === 'ios' ? 'rgb' : 'yuv'}
      />

      {/* Face positioning guide — shown during pre-calibration AND calibration.
          Hidden during the active session so it doesn't distract while speaking. */}
      {isCalibrating && viewSize && !detectionState.needsRecalibration && (
        <FaceGuide
          landmarks={detectionState.latestLandmarks}
          imageSize={detectionState.imageSize}
          viewSize={viewSize}
          centerYRatio={0.60}
        />
      )}

      {/* Facial SVG mesh overlay (only after calibration) */}
      {!isCalibrating && detectionState.faceInFrame && viewSize && (
        <FacialOutlines
          landmarks={detectionState.latestLandmarks}
          imageSize={detectionState.imageSize}
          viewSize={viewSize}
          activeSignals={detectionState.activeSignals}
          signalTiers={detectionState.signalTiers}
        />
      )}

      {/* Top + bottom gradient veils for control-bar legibility on bright cameras */}
      {!isCalibrating && (
        <>
          <View style={styles.topGradient} pointerEvents="none" />
          <View style={styles.bottomGradient} pointerEvents="none" />
        </>
      )}

      {!detectionState.faceInFrame && (
        <View style={styles.dimmingOverlay} />
      )}

      {/* ── Dev-only detection HUD + toggle ── */}
      {__DEV__ && (
        <TouchableOpacity
          style={[styles.hudToggle, showHUD && styles.hudToggleActive]}
          onPress={() => setShowHUD((v) => !v)}
          accessibilityLabel="Toggle detection HUD"
        >
          <Icon name="bug" size={size.iconSm} color={showHUD ? '#22D3EE' : withAlpha(c.text.primary, 0.6)} />
        </TouchableOpacity>
      )}
      {__DEV__ && showHUD && !isCalibrating && (
        <DetectionHUD debug={detectionState.debug} />
      )}

      <SafeAreaView style={styles.safeArea}>

        {/* ── TOP SECTION ── */}
        <View style={styles.topContainer}>

          {/* FaceFrameGuard is only shown during the active session — during
              pre-calibration and calibration the FaceGuide oval already gives
              live positioning feedback, so the banner would be redundant. */}
          {!isCalibrating && (!detectionState.faceInFrame || detectionState.lightingWarning) && (
            <FaceFrameGuard
              faceInFrame={detectionState.faceInFrame}
              lightingWarning={detectionState.lightingWarning}
            />
          )}

          {/* PRE-CALIBRATION — always shown during pre-cal so the user has a
              stable reference while moving into position. */}
          {isPreCalibration && (
            <View style={styles.preCalibWrapper}>
              <BlurView intensity={Platform.OS === 'ios' ? 70 : 100} tint="dark" style={styles.preCalibBlur}>
                {/* Decorative watermark */}
                <View style={styles.preCalibWatermark} pointerEvents="none">
                  <Icon name="sparkles" size={140} color="#FFE9A0" />
                </View>

                <View style={styles.preCalibInner}>
                  <View style={styles.preCalibIconCircle}>
                    <Icon name="sparkles-outline" size={size.tabIcon} color="#FFE9A0" />
                  </View>
                  <Text style={styles.preCalibTitle}>Ready to begin?</Text>
                  <Text style={styles.preCalibBody}>
                    Look at the camera. We spend 15 seconds learning what your face looks like at rest.
                  </Text>
                </View>
              </BlurView>
            </View>
          )}

          {/* CALIBRATION IN PROGRESS */}
          {calibrationStarted && isCalibrating && !detectionState.needsRecalibration && (
            <CalibrationOverlay
              progress={detectionState.calibrationProgress}
              durationSeconds={CALIBRATION_DURATION_S}
              faceInFrame={detectionState.faceInFrame}
            />
          )}

          {/* CALIBRATION FAILED — too few face frames collected */}
          {detectionState.needsRecalibration && (
            <View style={styles.recalibWrapper}>
              <BlurView intensity={Platform.OS === 'ios' ? 70 : 100} tint="dark" style={styles.recalibBlur}>
                {/* Decorative watermark */}
                <View style={styles.recalibWatermark} pointerEvents="none">
                  <Icon name="refresh-circle" size={150} color="#FCD34D" />
                </View>

                <View style={styles.recalibInner}>
                  <View style={styles.recalibIconCircle}>
                    <Icon name="refresh-outline" size={size.tabIcon} color="#FCD34D" />
                  </View>
                  <Text style={styles.recalibTitle}>Let's try that again</Text>
                  <Text style={styles.recalibBody}>
                    Your face wasn't in frame long enough. Look straight at the camera and tap below to retry.
                  </Text>
                  <TouchableOpacity style={styles.recalibButton} onPress={handleRetryCalibration}>
                    <Text style={styles.recalibButtonText}>Recalibrate</Text>
                  </TouchableOpacity>
                </View>
              </BlurView>
            </View>
          )}

          {/* ACTIVE SESSION: prompt card */}
          {!isCalibrating && detectionState.faceInFrame && session.currentPrompt && (
            <View style={styles.promptWrapper}>
              <CognitivePromptCard
                prompt={session.currentPrompt}
                currentIndex={session.currentPromptIndex}
                totalCount={prompts.length}
                onNext={session.nextPrompt}
              />
            </View>
          )}
        </View>

        {/* ── MIDDLE: Awareness nudges ── */}
        {!isCalibrating && detectionState.faceInFrame && (
          <AwarenessOverlay
            activeSignals={detectionState.activeSignals}
            newSignals={detectionState.newSignals}
            nudgeMode={session.nudgeMode}
            signalTiers={detectionState.signalTiers}
          />
        )}

        {/* ── BOTTOM SECTION ── */}
        {isPreCalibration && (
          <View style={styles.readyContainer}>
            <TouchableOpacity
              style={[
                styles.readyButton,
                !detectionState.faceInFrame && styles.readyButtonDisabled,
              ]}
              onPress={handleReadyToCalibrate}
              disabled={!detectionState.faceInFrame}
              accessibilityLabel="I'm ready to calibrate"
            >
              <Text style={styles.readyButtonText}>
                {detectionState.faceInFrame ? "I'm Ready" : "Move into frame first"}
              </Text>
            </TouchableOpacity>
            <Text style={styles.readySubtext}>Keep a neutral expression during calibration</Text>
          </View>
        )}

        {!isCalibrating && !detectionState.needsRecalibration && (
          <View style={styles.bottomSection}>
            {/* Timer pill */}
            <View style={styles.timerWrapper}>
              <BlurView intensity={Platform.OS === 'ios' ? 50 : 90} tint="dark" style={styles.timerPill}>
                <View style={styles.timerDot} />
                <Text style={styles.timerText}>{formatTimer(elapsedSeconds)}</Text>
              </BlurView>
            </View>

            {/* Frosted pill control bar */}
            <View style={styles.controlBarWrapper}>
              <BlurView intensity={Platform.OS === 'ios' ? 60 : 100} tint="dark" style={styles.controlBarBlur}>
                <TouchableOpacity
                  style={[styles.controlButton, isMuted && styles.controlButtonActive]}
                  onPress={handleMuteToggle}
                  accessibilityLabel={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                >
                  <Icon name={isMuted ? 'mic-off' : 'mic-outline'} size={size.icon} color={c.text.primary} />
                  <Text style={styles.controlLabel}>{isMuted ? 'Muted' : 'Mic'}</Text>
                </TouchableOpacity>

                <View style={styles.controlDivider} />

                <TouchableOpacity
                  style={[styles.controlButton, session.nudgeMode === 'OFF' && styles.controlButtonActive]}
                  onPress={session.toggleNudgeMode}
                  accessibilityLabel={session.nudgeMode === 'ON' ? 'Turn off notes' : 'Turn on notes'}
                >
                  <Icon name={session.nudgeMode === 'ON' ? 'bulb-outline' : 'bulb'} size={size.icon} color={c.text.primary} />
                  <Text style={styles.controlLabel}>
                    {session.nudgeMode === 'ON' ? 'Notes' : 'Quiet'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.controlDivider} />

                <TouchableOpacity
                  style={styles.endButton}
                  onPress={handleEndSession}
                  accessibilityLabel="End session"
                >
                  <View style={styles.endButtonInner}>
                    <Icon name="stop" size={size.iconSm} color={c.text.primary} />
                  </View>
                  <Text style={styles.controlLabel}>End</Text>
                </TouchableOpacity>
              </BlurView>
            </View>
          </View>
        )}

      </SafeAreaView>

      {exitSheet}

      <PromptBottomSheet
        visible={showEndPrompt}
        onClose={() => setShowEndPrompt(false)}
        title="End session?"
        message="Your progress so far will be saved."
        icon="stop-circle-outline"
        primaryButton={{ label: 'End Session', onPress: goToReflection }}
        secondaryButton={{ label: 'Keep Going', onPress: () => {} }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: c.shadow,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: c.shadow,
  },
  noCamera: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  noCameraText: {
    marginBottom: spacing.md,
  },
  dimmingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: withAlpha(c.shadow, 0.4),
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 220,
    backgroundColor: withAlpha(c.shadow, 0.18),
  },
  hudToggle: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 56 : 40,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: withAlpha(c.shadow, 0.55),
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 201,
  },
  hudToggleActive: {
    backgroundColor: 'rgba(34, 211, 238, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.5)',
  },
  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 240,
    backgroundColor: withAlpha(c.shadow, 0.28),
  },
  topContainer: {
    alignItems: 'center',
    marginTop: Platform.OS === 'ios' ? 8 : 24,
    zIndex: 50,
  },
  promptWrapper: {
    width: '100%',
  },
  bottomSection: {
    paddingBottom: Platform.OS === 'ios' ? 18 : 22,
    alignItems: 'center',
  },

  // ── Timer pill ──
  timerWrapper: {
    borderRadius: radius.full,
    overflow: 'hidden',
    marginBottom: 14,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: Platform.OS === 'android' ? 0 : 3,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: Platform.OS === 'android' ? 'rgba(20,20,26,0.72)' : 'rgba(20,20,26,0.30)',
  },
  timerDot: {
    width: 7,
    height: 7,
    borderRadius: radius.xs,
    backgroundColor: '#34D399',
    marginRight: 8,
    shadowColor: '#34D399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  timerText: {
    color: withAlpha(c.text.primary, 0.92),
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.8,
    fontVariant: ['tabular-nums'],
  },

  // ── Control bar (single frosted pill) ──
  controlBarWrapper: {
    borderRadius: radius.pill,
    overflow: 'hidden',
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: Platform.OS === 'android' ? 0 : 4,
  },
  controlBarBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: Platform.OS === 'android' ? 'rgba(18,18,24,0.78)' : 'rgba(18,18,24,0.36)',
  },
  controlButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    borderRadius: radius.card,
    minWidth: 72,
  },
  controlButtonActive: {
    backgroundColor: withAlpha(c.text.primary, 0.14),
  },
  controlDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: withAlpha(c.text.primary, 0.12),
    marginHorizontal: 2,
  },
  controlLabel: {
    color: withAlpha(c.text.primary, 0.92),
    fontSize: 10.5,
    marginTop: 3,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  endButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    minWidth: 72,
  },
  endButtonInner: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },

  // ── Pre-calibration card ──
  preCalibWrapper: {
    marginHorizontal: 16,
    borderRadius: radius.sheet,
    overflow: 'hidden',
    // Light shadow — large shadows on Android render as a dark halo around
    // the card that reads as a "thick border" against bright backgrounds.
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: Platform.OS === 'android' ? 0 : 6,
  },
  preCalibBlur: {
    borderRadius: radius.sheet,
    overflow: 'hidden',
    backgroundColor: Platform.OS === 'android' ? 'rgba(12,12,18,0.78)' : 'rgba(12,12,18,0.36)',
  },
  preCalibWatermark: {
    position: 'absolute',
    right: -30,
    bottom: -28,
    opacity: 0.11,
    transform: [{ rotate: '-15deg' }],
    zIndex: 0,
  },
  preCalibInner: {
    paddingVertical: 30,
    paddingHorizontal: 26,
    alignItems: 'center',
    zIndex: 1,
  },
  preCalibIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 233, 160, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  preCalibTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: c.text.primary,
    marginBottom: 10,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  preCalibBody: {
    fontSize: 14.5,
    fontWeight: '400',
    color: withAlpha(c.text.primary, 0.66),
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 290,
  },

  // ── Recalibration card ──
  recalibWrapper: {
    marginHorizontal: 16,
    borderRadius: radius.sheet,
    overflow: 'hidden',
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: Platform.OS === 'android' ? 0 : 6,
  },
  recalibBlur: {
    borderRadius: radius.sheet,
    overflow: 'hidden',
    backgroundColor: Platform.OS === 'android' ? 'rgba(12,12,18,0.82)' : 'rgba(12,12,18,0.38)',
  },
  recalibWatermark: {
    position: 'absolute',
    right: -34,
    top: -30,
    opacity: 0.10,
    transform: [{ rotate: '15deg' }],
    zIndex: 0,
  },
  recalibInner: {
    paddingVertical: 30,
    paddingHorizontal: 26,
    alignItems: 'center',
    zIndex: 1,
  },
  recalibIconCircle: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: 'rgba(252, 211, 77, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  recalibTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: c.text.primary,
    marginBottom: 10,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  recalibBody: {
    fontSize: 14.5,
    color: withAlpha(c.text.primary, 0.66),
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 290,
    marginBottom: 20,
  },
  recalibButton: {
    paddingVertical: 13,
    paddingHorizontal: 36,
    borderRadius: radius.full,
    backgroundColor: '#FBBF24',
    shadowColor: '#FBBF24',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  recalibButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1F1A0A',
    letterSpacing: 0.3,
  },

  // ── "I'm Ready" CTA ──
  readyContainer: {
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 14 : 22,
    alignItems: 'center',
  },
  readyButton: {
    width: '100%',
    paddingVertical: 18,
    borderRadius: radius.full,
    backgroundColor: '#34D399',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#34D399',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  readyButtonDisabled: {
    backgroundColor: 'rgba(100,100,120,0.55)',
    shadowOpacity: 0,
    elevation: 0,
  },
  readyButtonText: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#04220F',
    letterSpacing: 0.2,
  },
  readySubtext: {
    fontSize: 12,
    color: withAlpha(c.text.primary, 0.40),
    marginTop: 12,
    letterSpacing: 0.3,
    fontWeight: '500',
  },
});
