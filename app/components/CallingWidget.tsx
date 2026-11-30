import React, { useEffect, useRef, useState } from "react";
// The DARK elevation set, imported statically because these live in a static
// StyleSheet. Scheme-aware surfaces should prefer `useTheme().elevation`.
import { elevationDark } from "../design-system/elevation";
import {
  AccessibilityInfo,
  Animated, // <-- IMPORTED
  Easing, // <-- IMPORTED
  Linking,
  Modal,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
// Import icons
import FAIcon from "react-native-vector-icons/FontAwesome5"; // For Scenario Icon (compatibility)

// These imports are correct for a React Native environment (Expo)
import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from "expo-av";
import { LinearGradient } from "expo-linear-gradient"; // <-- IMPORTED
// These imports are correct for a React Native environment (Native Modules)
import {
  AUDIO_FORMATS,
  AUDIO_SOURCES,
  CHANNEL_CONFIGS,
  InputAudioStream,
} from "@dr.pogodin/react-native-audio";
import DeviceInfo from "react-native-device-info";

import * as SecureStore from "expo-secure-store";
import * as Localization from "expo-localization";


import { API_BASE_URL } from "../api/constants";
import type { CrisisResource } from "../api/crisis";
import { SECURE_KEYS_NAME } from "../constants/secureStorageKeys";
import { size, typography, Icon, icons, fonts, makeStyles, useTheme, withAlpha, radius, spacing, castShadow, noShadow } from "../design-system";
import { callerGlyph } from "../util/callerGlyph";
import {
  FILLER_FINISH_TIMEOUT_MS,
  FILLER_START_DELAY_MS,
  FillerPlayer,
  shouldStartFiller,
} from "../util/audio/fillerPlayer";
import {
  HANDOVER_REPLY_WAIT_MAX_MS,
  HandoverPlayer,
  decideHandoverArrival,
  parseHandoverMessage,
  shouldAckHandover,
} from "../util/audio/handoverPlayer";
import { voiceVolumeOrDefault, volumeCorrection } from "../util/audio/voiceVolume";
import {
  ECHO_WARNING_TEXT,
  ECHO_WARNING_VISIBLE_MS,
  shouldShowEchoWarning,
} from "../util/echoWarning";
import { isHeadsetConnected } from "../util/functions/headset";
import { runBeforeCallGate } from "../util/functions/callAllowance";
import { evaluateCallGate, useCallGate } from "../util/functions/useCallGate";
import { CALL_GATE_COPY } from "../util/functions/callGate";
import { useRegisterNativeModal } from "../stores/nativeModal";
import { useCallHintsStore } from "../stores/callHints";
import { useOnScreen } from "../design-system/useOnScreen";

type CallExitPayload = {
  reason: string | null;
  shouldComplete: boolean;
};

// CrisisResource (imported from api/crisis, shared with the Resources screen
// and the buddy sheets) mirrors sw-be-2/src/config/CrisisResources.ts. The
// backend resolves it by country with the same getCrisisResource lookup as
// GET /crisis-resources and sends it over the `crisis_resources` WS event
// when a crisis phrase is detected mid-call. `phone` may be empty and `url`
// is optional: the DEFAULT (unknown-country) resource has no phone, only a url.

type CallEndAcknowledgementPayload = {
  reason: string | null;
};

type CallPlaybackState =
  | "connecting"
  | "user_listening"
  | "agent_preparing"
  | "agent_playing"
  | "interrupting"
  | "ending"
  | "technical_difficulty";

type Props = {
  websocketUrl: string;
  userId?: string;
  sampleRate?: number;
  onCallStart?: () => Promise<string | null>;
  /**
   * Runs BEFORE the headphones and volume gate on a tap of the call button.
   * Resolve true to stop: the screen has answered the tap itself (the call
   * screen's "Out of calls" sheet, when the wallet says no call can start).
   * Must never start an activity or spend anything; on any doubt resolve
   * false and the call goes on exactly as without it. Not run for autoStart.
   */
  onBeforeCallGate?: () => Promise<boolean>;
  onCallEnd?: (payload: CallExitPayload) => void | Promise<void>;
  onCallEndAcknowledged?: (
    payload: CallEndAcknowledgementPayload,
  ) => void | Promise<void>;
  ringtoneAsset?: number;
  ringtoneUri?: string;
  scenarioId?: string;
  agentName: string;
  agentDesignation: string;
  scenarioIcon: string;
  practiceActivityId?: string; // <-- ADDED
  /**
   * Connect on mount instead of waiting for the call button.
   *
   * For the once-ever first call, which arrives as an INCOMING call: the user
   * has already pressed Answer on the ringing screen, and making them press a
   * second, differently-shaped button to actually connect would break the one
   * illusion the whole experience rests on.
   *
   * Only ever passed by a screen that has already run its own headphone check;
   * `startCall` still runs its own, so a headset unplugged in between is caught
   * here rather than trusted away.
   */
  autoStart?: boolean;
  /**
   * The call belongs to a program day (the screen was opened with a
   * `packContext`). Changes only what a program needs: the call can be
   * cancelled while it connects, a dropped line asks what to do instead of
   * counting as done, and the time-limit message does not send them away
   * until tomorrow. Library calls leave this off and behave as before.
   */
  inProgram?: boolean;
  /** Fires once the call socket is open: the call really connected. */
  onCallConnected?: () => void;
  /**
   * Program calls only: the line dropped after the agent spoke and the user
   * chose "Try again" (start a fresh call) or "Finish" (count it as done).
   * Throw to keep the dropped message on screen, e.g. when the save failed.
   */
  onDroppedChoice?: (choice: "retry" | "finish") => void | Promise<void>;
};
const DEFAULT_SAMPLE_RATE = 24000;

/** What the user sees when the microphone permission is refused. */
const MIC_DENIED_TEXT = "Speechworks needs the microphone for this call.";

/** The container's bottom padding — shared so the floating suggestions panel
 *  and the dock can never disagree about where the bottom of the screen is.
 *
 *  A plain visual offset, NOT a safe-area value. This widget renders in two
 *  contexts with different owners: FirstCall wraps it in `<Screen
 *  edges={["top","bottom"]}>`, which already applies the bottom inset, while
 *  PhoneCall's `mainContent` applies it itself. Adding a nav-bar inset here as
 *  well would double-pad the FirstCall case. */
const DOCK_BOTTOM_INSET = 40;
const CALL_DEBUG_LOGS_ENABLED = __DEV__;

const callDebugLog = (...args: unknown[]) => {
  if (CALL_DEBUG_LOGS_ENABLED) {
    console.log(...args);
  }
};

const shouldRewriteStreamOrigin = (hostname: string) =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  /^10\./.test(hostname) ||
  /^192\.168\./.test(hostname);

const normalizePlayableStreamUrl = (rawUrl: string) => {
  if (!API_BASE_URL) {
    return rawUrl;
  }

  try {
    const streamUrl = new URL(rawUrl);
    const apiUrl = new URL(API_BASE_URL);

    if (__DEV__ && shouldRewriteStreamOrigin(streamUrl.hostname)) {
      streamUrl.protocol = apiUrl.protocol;
      streamUrl.host = apiUrl.host;
      return streamUrl.toString();
    }
  } catch (error) {
    console.warn("[Audio] Failed to normalize stream URL:", error);
  }

  return rawUrl;
};

// Buffer / pacing constants
const JITTER_BUFFER_MS = 300;
const MAX_BUFFER_MS = 400;
const FADE_MS = 12;
const WS_CONNECT_TIMEOUT_MS = 12000;
const CALL_READY_TIMEOUT_MS = 15000;
const AUDIO_START_TIMEOUT_MS = 12000;
const THINKING_LABEL_DELAY_MS = 350;
const MISSED_SPEECH_WATCHDOG_MS = 2600;
const LOCAL_SPEECH_COOLDOWN_MS = 650;
const LOCAL_SPEECH_RMS_THRESHOLD = 0.018;
const POST_PLAYBACK_READY_DELAY_MS = 120;
const VISUAL_USER_LISTENING_DELAY_MS = 180;
const VISUAL_INTERRUPT_MIN_MS = 300;
const MIC_LEVEL_UPDATE_INTERVAL_MS = 50;
const MIC_LEVEL_DECAY_MS = 260;

// RESAMPLER WORKLET (unchanged)
const RESAMPLER_WORKLET_CODE = `
class ResamplerProcessor extends AudioWorkletProcessor {
constructor() { super(); }
mixToMono(inputs) {
  if (!inputs || inputs.length === 0) return new Float32Array(0);
  if (inputs.length === 1) return inputs[0].slice(0);
  const len = inputs[0].length;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let s = 0;
    for (let ch = 0; ch < inputs.length; ch++) s += inputs[ch][i] || 0;
    out[i] = s / inputs.length;
  }
  return out;
}
resample(inputBuffer, inputSampleRate, outputSampleRate) {
  if (inputSampleRate === outputSampleRate) return inputBuffer;
  const ratio = inputSampleRate / outputSampleRate;
  const newLength = Math.round(inputBuffer.length / ratio);
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const oldIndex = i * ratio;
    const i0 = Math.floor(oldIndex);
    const t = oldIndex - i0;
    const a = inputBuffer[i0] ?? 0;
    const b = inputBuffer[i0 + 1] ?? a;
    result[i] = a + (b - a) * t;
  }
  return result;
}
floatTo16BitPCM(input) {
  const buf = new ArrayBuffer(input.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < input.length; i++) {
    let s = input[i];
    if (isNaN(s) || !isFinite(s)) s = 0;
    s = Math.max(-1, Math.min(1, s));
    const val = Math.round(s * 32767);
    view.setInt16(i * 2, val, true);
  }
  return buf;
}
process(inputs) {
  const inputChannels = inputs[0];
  if (!inputChannels || inputChannels.length === 0) return true;
  const mono = this.mixToMono(inputChannels);
  const down = this.resample(mono, sampleRate, ${DEFAULT_SAMPLE_RATE});
  const pcm = this.floatTo16BitPCM(down);
  this.port.postMessage(pcm, [pcm]);
  return true;
}
}
registerProcessor("resampler-processor", ResamplerProcessor);
`;

// PLAYBACK WORKLET (unchanged)
const PLAYBACK_WORKLET_CODE = `
class PlaybackProcessor extends AudioWorkletProcessor {
constructor() {
  super();
  this.capacity = Math.max(16384, Math.floor(0.5 * sampleRate));
  this.buffer = new Float32Array(this.capacity);
  this.readPos = 0;
  this.samplesQueued = 0;
  this.sourceOffset = 0.0;
  this._previouslyHadSamples = false;
  this.baseRate = 0.92;
  this.targetPlaybackRate = this.baseRate;
  this.currentPlaybackRate = this.baseRate;
  this.maxRateStepPerFrame = 0.0002;
  this.initialThreshold = Math.floor(${JITTER_BUFFER_MS} / 1000 * sampleRate);
  this.fadeSamples = Math.max(1, Math.floor(${FADE_MS} / 1000 * sampleRate));
  this.silenceToPlaybackRamp = 0;
  this.initialized = false;
  this.maxBufferLength = Math.floor(${MAX_BUFFER_MS} / 1000 * sampleRate);
  this.justWarmed = false;
  this.finalExpected = false;

  this.port.onmessage = (e) => {
    const msg = e.data;
    if (!msg) return;
    if (msg.cmd === "init") {
      if (msg.thresholdSamples) this.initialThreshold = msg.thresholdSamples;
      if (msg.fadeSamples) this.fadeSamples = msg.fadeSamples;
      if (typeof msg.playbackRate === "number") {
        this.baseRate = Math.max(0.75, Math.min(1.0, msg.playbackRate));
        this.targetPlaybackRate = Math.min(this.targetPlaybackRate, this.baseRate);
      }
      this.initialized = true;
      return;
    }
    if (msg.cmd === "set_rate" && typeof msg.rate === "number") {
      const requested = msg.rate;
      if (msg.allowAboveBase) {
        this.targetPlaybackRate = Math.max(0.75, Math.min(1.25, requested));
      } else {
        this.targetPlaybackRate = Math.max(0.75, Math.min(this.baseRate, requested));
      }
      return;
    }
    // Simplified handler: just set the flag. The process() loop will handle sending the message reliably.
    if (msg.cmd === "final_expected") {
        this.finalExpected = true;
        return;
    }
    if (msg.cmd === "chunk" && msg.buffer) {
      const arr = new Float32Array(msg.buffer);
      this._pushToRing(arr);
      if (this.samplesQueued >= this.initialThreshold) {
        this.justWarmed = true;
      } else {
        this.justWarmed = false;
      }
    }
    if (msg.cmd === "flushImmediate") {
      this.readPos = 0;
      this.samplesQueued = 0;
      this.sourceOffset = 0.0;
      this.silenceToPlaybackRamp = 0;
      this._previouslyHadSamples = false;
      this.currentPlaybackRate = this.targetPlaybackRate = this.baseRate;
      this.port.postMessage({ cmd: "drain" });
    }
    if (msg.cmd === "flush") {
      this.readPos = 0;
      this.samplesQueued = 0;
      this.sourceOffset = 0.0;
      this.silenceToPlaybackRamp = 0;
      this._previouslyHadSamples = false;
      this.currentPlaybackRate = this.targetPlaybackRate = this.baseRate;
    }
  };
}

_ensureCapacity(additional) {
  if (this.samplesQueued + additional <= this.capacity) return;
  let newCap = this.capacity;
  while (newCap < this.samplesQueued + additional) newCap *= 2;
  const newBuf = new Float32Array(newCap);
  if (this.samplesQueued > 0) {
    if (this.readPos + this.samplesQueued <= this.capacity) {
      newBuf.set(this.buffer.subarray(this.readPos, this.readPos + this.samplesQueued), 0);
    } else {
      const first = this.buffer.subarray(this.readPos, this.capacity);
      const second = this.buffer.subarray(0, (this.readPos + this.samplesQueued) % this.capacity);
      newBuf.set(first, 0);
      newBuf.set(second, first.length);
    }
  }
  this.buffer = newBuf;
  this.capacity = newCap;
  this.readPos = 0;
}

_pushToRing(arr) {
  const len = arr.length;
  if (this.samplesQueued + len > this.maxBufferLength) return;
  this._ensureCapacity(len);
  let writePos = (this.readPos + this.samplesQueued) % this.capacity;
  if (writePos + len <= this.capacity) {
    this.buffer.set(arr, writePos);
  } else {
    const firstLen = this.capacity - writePos;
    this.buffer.set(arr.subarray(0, firstLen), writePos);
    this.buffer.set(arr.subarray(firstLen), 0);
  }
  this.samplesQueued += len;
  if (!this._previouslyHadSamples && this.samplesQueued > 0) {
    this.silenceToPlaybackRamp = 0;
    this._previouslyHadSamples = true;
  }
}

_readInterpolatedSample() {
  if (this.samplesQueued <= 0) return null;
  const integerOffset = Math.floor(this.sourceOffset);
  const frac = this.sourceOffset - integerOffset;
  const idx0 = (this.readPos + integerOffset) % this.capacity;
  const idx1 = (this.readPos + integerOffset + 1) % this.capacity;
  const v0 = this.buffer[idx0] || 0;
  const v1 = this.buffer[idx1] || 0;
  const sample = v0 * (1 - frac) + v1 * frac;
  this.sourceOffset += this.currentPlaybackRate;
  let consumed = Math.floor(this.sourceOffset);
  if (consumed > 0) {
    this.readPos = (this.readPos + consumed) % this.capacity;
    this.samplesQueued = Math.max(0, this.samplesQueued - consumed);
    this.sourceOffset = this.sourceOffset - consumed;
  }
  return sample;
}

process(inputs, outputs) {
  const out = outputs[0];
  if (!out || out.length === 0) return true;
  const channel = out[0];

  if (!this.initialized) {
    for (let i = 0; i < channel.length; i++) channel[i] = 0;
    return true;
  }

  const allowedTarget = this.justWarmed ? Math.min(this.targetPlaybackRate, this.baseRate) : Math.min(this.targetPlaybackRate, this.baseRate);
  const rateDiff = allowedTarget - this.currentPlaybackRate;
  const step = this.maxRateStepPerFrame;
  if (Math.abs(rateDiff) > step) {
    this.currentPlaybackRate += Math.sign(rateDiff) * step;
  } else {
    this.currentPlaybackRate = allowedTarget;
  }

  if (this.samplesQueued < this.initialThreshold) {
    for (let i = 0; i < channel.length; i++) channel[i] = 0;
    // --- START: MODIFICATION ---
    // Simplified drain check during warmup
    if (this.samplesQueued === 0 && this._previouslyHadSamples) {
        this._previouslyHadSamples = false;
        this.port.postMessage({ cmd: "drain" });
    }
    // --- END: MODIFICATION ---
    return true;
  }

  const lowWaterMark = Math.floor(this.initialThreshold * 0.5);
  if (this.samplesQueued < lowWaterMark) {
    const diff = this.baseRate - this.currentPlaybackRate;
    const smallStep = Math.min(Math.abs(diff), this.maxRateStepPerFrame);
    if (diff > 0) this.currentPlaybackRate += smallStep;
    else this.currentPlaybackRate -= Math.min(Math.abs(diff), this.maxRateStepPerFrame);
  }

  for (let i = 0; i < channel.length; i++) {
    const s = this._readInterpolatedSample();
    if (s === null) {
      channel[i] = 0;
      this.silenceToPlaybackRamp = 0;
      continue;
    }
    if (this.silenceToPlaybackRamp < this.fadeSamples) {
      const g = (this.silenceToPlaybackRamp + 1) / this.fadeSamples;
      channel[i] = s * g;
      this.silenceToPlaybackRamp++;
    } else {
      channel[i] = s;
    }
  }

  // --- START: MODIFICATION - Robust Drain and Final Logic ---
  if (this.samplesQueued > 0) {
      this._previouslyHadSamples = true;
  } else { // samplesQueued is 0
      if (this._previouslyHadSamples) {
          // We just drained
          this.port.postMessage({ cmd: 'drain' });
          // console.log("Worklet drained."); // Optional: uncomment for debugging
      }
      this._previouslyHadSamples = false;
  }

if (this.finalExpected) {
  // Accept truly empty OR "nearly empty" buffers as drained.
  const nearlyEmptyThreshold = Math.max(1, this.fadeSamples); // small grace area
  if (this.samplesQueued === 0) {
    this.port.postMessage({ cmd: "final_done" });
    this.finalExpected = false;
  } else if (this.samplesQueued <= nearlyEmptyThreshold) {
    // Force-clean the tiny remainder — avoids sticking on residual samples.
    this.readPos = 0;
    this.samplesQueued = 0;
    this.sourceOffset = 0.0;
    this.port.postMessage({ cmd: "final_done" });
    this.finalExpected = false;
  }
}

  return true;
  // --- END: MODIFICATION ---
}
}
registerProcessor("playback-processor", PlaybackProcessor);
`;

// ---- Component starts here ----

// Helper function to format seconds into MM:SS

const CallingWidget: React.FC<Props> = ({
  websocketUrl,
  userId = "anonymous",
  sampleRate = DEFAULT_SAMPLE_RATE,
  onCallStart,
  onBeforeCallGate,
  onCallEnd,
  onCallEndAcknowledged,
  ringtoneAsset,
  ringtoneUri,
  scenarioIcon,
  autoStart = false,
  inProgram = false,
  onCallConnected,
  onDroppedChoice,
}) => {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<any>();
  const [isCalling, setIsCalling] = useState(false);
  const [status, setStatus] = useState("Connecting..."); // Changed initial status
  const [, setTurn] = useState<"user" | "agent" | null>(null);
  const [callPlaybackState, setCallPlaybackState] =
    useState<CallPlaybackState>("connecting");
  const [visualCallState, setVisualCallState] =
    useState<CallPlaybackState>("connecting");
  const [, setSound] = useState<Audio.Sound | null>(null);
  const [headsetConnected, setHeadsetConnected] = useState(
    Platform.OS === "web" ? true : false,
  );
  // The one pre-call screen: headphones, then volume (useCallGate).
  const [showHeadsetPrompt, setShowHeadsetPrompt] = useState(false);
  // Set when that screen finishes, so the restarted `startCall` does not ask again.
  const callGatePassedRef = useRef(false);

  // --- NEW UI STATE ---
  const [isMuted, setIsMuted] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  // --- ⬇️ MODIFIED: This is now dynamic state ⬇️ ---
  const [suggestedResponses, setSuggestedResponses] = useState<string[]>([]);
  // --- ⬇️ ADDED: State for notification dot ⬇️ ---
  const [showNotificationDot, setShowNotificationDot] = useState(false);
  // --- ⬇️ ADDED: Cost control state ⬇️ ---
  /**
   * Measured height of the control dock.
   *
   * The suggestions panel floats above it, and "above it" has to be a real
   * number: the end-call button is taller than the pill it sits in, so the
   * dock's height is not something that can be assumed from its padding.
   */
  const [dockHeight, setDockHeight] = useState(0);
  const [idleWarningVisible, setIdleWarningVisible] = useState(false);
  const [idleCountdown, setIdleCountdown] = useState<number | null>(null);
  const [callEndReason, setCallEndReason] = useState<string | null>(null);
  // Crisis support resource (backend's `crisis_resources` WS event — sent
  // just before `call_ended: {reason:"crisis"}`). Gated ONLY on this being
  // non-null, deliberately NOT on `isCalling`/`callEndReason` — the resource
  // must stay visible through and after the call ending, not disappear the
  // instant the socket closes. Cleared only by the user dismissing it.
  const [crisisResource, setCrisisResource] = useState<CrisisResource | null>(
    null,
  );
  const [maxCallDurationMs, setMaxCallDurationMs] = useState<number | null>(null);
  const [, setIsAgentAudioPlaying] = useState(false);
  const [isCallEndAckInProgress, setIsCallEndAckInProgress] = useState(false);
  /** The last press on the call-ended message failed (the save did not land). */
  const [callEndAckFailed, setCallEndAckFailed] = useState(false);
  /** Between the call press and the socket opening ("Calling…", "Connecting…"). */
  const [isConnecting, setIsConnecting] = useState(false);
  /** The microphone permission was refused. Cleared on the next attempt. */
  const [micDenied, setMicDenied] = useState(false);
  const micDeniedRef = useRef(false);
  // --- ⬇️ Take-your-time mode + presence heartbeat (Phase D — SPEECHWORKS-
  // STRATEGY.md §6.2/CALL-INTEGRITY-PLAN.md workstream A). The backend has
  // fully supported both since before this UI existed (obj.takeYourTime at
  // join, WsEventType.PRESENCE/END_OF_TURN) — this wires the app up to
  // actually send them. ⬇️ ---
  const [takeYourTime, setTakeYourTime] = useState(false);

  /**
   * TEACHING THE HOURGLASS, WITHOUT PUTTING WORDS ON THE SCREEN.
   *
   * An hourglass reads as "you are being timed" — the exact opposite of what
   * this control does. Nobody guesses it, and the toggle used to answer a
   * press with nothing but a colour change, so even the curious learned
   * nothing. For an audience who block mid-sentence, that is the one control
   * on this screen they most need to find.
   *
   * The fix adds no element: the icon BREATHES until it has been pressed once
   * ever, and the press is answered in the status line that is already sitting
   * under the orbs. `takeYourTimeTried` is what retires the pulse for good.
   */
  const takeYourTimeTried = useCallHintsStore((s) => s.takeYourTimeTried);
  const markTakeYourTimeTried = useCallHintsStore(
    (s) => s.markTakeYourTimeTried,
  );
  const [toggleHint, setToggleHint] = useState<string | null>(null);
  const toggleHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "Turn your volume down a little." when the server says the mic hears the call.
  const [echoWarningVisible, setEchoWarningVisible] = useState(false);
  const echoWarningShownRef = useRef(false);
  const echoWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const takeYourTimePulse = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  const onScreen = useOnScreen();   // endless loops only while this can be seen
  // --- ⬆️ END take-your-time state ⬆️ ---

  // Register each native <Modal> this widget can present so app-level exclusive
  // modals defer instead of stacking (two live native Modals freeze iOS touch).
  useRegisterNativeModal(showHeadsetPrompt);
  useRegisterNativeModal(idleWarningVisible);
  useRegisterNativeModal(callEndReason !== null && !isCalling);
  useRegisterNativeModal(crisisResource !== null);
  const [missedSpeechCueVisible, setMissedSpeechCueVisible] = useState(false);
  const [missedSpeechCueCount, setMissedSpeechCueCount] = useState(0);
  // --- ⬆️ END NEW UI STATE ⬆️ ---

  const ws = useRef<WebSocket | null>(null);
  const presenceIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const componentMountedRef = useRef(true);
  const callPlaybackStateRef = useRef<CallPlaybackState>("connecting");
  const visualCallStateRef = useRef<CallPlaybackState>("connecting");
  const visualStateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const visualInterruptStartedAtRef = useRef<number | null>(null);
  const micLevelAnim = useRef(new Animated.Value(0)).current;
  const micLevelDecayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const lastMicVisualUpdateAtRef = useRef(0);

  const playSeq = useRef(0);
  const forcedStartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Web Audio Refs
  const audioContext = useRef<AudioContext | null>(null);
  const resamplerNode = useRef<AudioWorkletNode | null>(null);
  const playbackNode = useRef<AudioWorkletNode | null>(null);

  // Native refs
  const micStream = useRef<InputAudioStream | null>(null);

  // pacing refs
  const isMicActive = useRef(false);
  const outgoingMicBuffer = useRef<ArrayBuffer[]>([]);
  const MAX_OUTGOING_CHUNKS = 300;
  const resamplerPortOnMessageHandler = useRef<
    ((ev: MessageEvent) => void) | null
  >(null);
  const pendingChunks = useRef<ArrayBuffer[]>([]);

  // Ringtone refs
  const ringIntervalRef = useRef<number | null>(null);
  const ringAudioCtxRef = useRef<AudioContext | null>(null);
  const ringOscillatorsRef = useRef<OscillatorNode[]>([]);
  const ringGainRef = useRef<GainNode | null>(null);

  const nativeRingtoneRef = useRef<Audio.Sound | null>(null);
  const nativeRingtoneLoading = useRef(false);

  const finalFallbackId = useRef<number | null>(null);

  const audioState = useRef<"IDLE" | "STARTING" | "STARTED" | "STOPPING">(
    "IDLE",
  );

  const isStopping = useRef(false);
  const callId = useRef(0);
  /**
   * A start is running. Set in the same tick as the press, before any await:
   * `audioState` only leaves IDLE after the call gate's await, so a double tap
   * used to pass the IDLE check twice and open two sockets.
   */
  const startInFlightRef = useRef(false);
  /** The user pressed hang-up. Anything else that ends a live call is a drop. */
  const userEndedRef = useRef(false);
  /** The user cancelled while the call was still connecting. */
  const cancelRequestedRef = useRef(false);
  /** The latest `onCallStart`. A redial queued behind a closing Modal must
   *  not call the one from the render before the screen moved on. */
  const onCallStartRef = useRef(onCallStart);
  onCallStartRef.current = onCallStart;
  const onBeforeCallGateRef = useRef(onBeforeCallGate);
  onBeforeCallGateRef.current = onBeforeCallGate;
  /**
   * Work that must wait until one of this widget's native Modals has fully
   * gone: navigating or presenting another Modal while one is still on screen
   * strands it over everything and freezes touch (see app/stores/nativeModal).
   * iOS reports the moment through `onDismiss`; Android has no such callback
   * and removes its Modal when `visible` turns false, so an effect runs it.
   */
  const afterHeadsetModalRef = useRef<(() => void) | null>(null);
  const afterEndModalRef = useRef<(() => void) | null>(null);

  const soundRef = useRef<Audio.Sound | null>(null);
  const playLock = useRef<boolean>(false);
  const hasStartedPlaying = useRef<boolean>(false);
  const lastPlayedUrl = useRef<string | null>(null);
  const lastPlayTimestamp = useRef<number>(0);

  // --- NEW REFS ---
  const callTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isMutedRef = useRef(false); // Ref for mute state for async listeners
  // --- ⬇️ ADDED: Ref to track current tips visibility for listener ⬇️ ---
  const showTipsRef = useRef(showTips);
  const idleCountdownRef = useRef<NodeJS.Timeout | null>(null);
  const callEndReasonRef = useRef<string | null>(null);
  const callReadyRef = useRef(false);
  const wsConnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const callReadyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const audioStartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const thinkingLabelTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const missedSpeechTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const postPlaybackReadyTimeoutRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);
  const agentAudioStartedRef = useRef(false);
  const currentPlaybackJobIdRef = useRef<string | null>(null);
  const currentPlaybackResponseIdRef = useRef<string | null>(null);
  const currentPlaybackDurationMsRef = useRef<number | null>(null);
  const currentPlaybackStartedAtMsRef = useRef<number | null>(null);
  const playbackStartedAckSentRef = useRef(false);
  const voiceCallV1EnabledRef = useRef(true);
  const agentPreparingStartedAtRef = useRef<number | null>(null);
  const thinkingVisibleAtRef = useRef<number | null>(null);
  const lastLocalSpeechAtRef = useRef(0);
  const lastPlaybackCompletedAtRef = useRef<number | null>(null);
  // Filler clips ("Mm-hm.") while a reply is prepared: app/util/audio/fillerPlayer.ts.
  // Their own sounds; never soundRef/playSeq, never playback_started/complete.
  const fillerPlayerRef = useRef<FillerPlayer | null>(null);
  const fillerTurnEndedAtRef = useRef<number | null>(null);
  const fillerPlayedThisWaitRef = useRef(false);
  const fillerUserSpokeRef = useRef(false);
  const fillerReplyStartingRef = useRef(false);
  const fillerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The handover line ("Sorry, I have a bad line...") in the OLD voice when
  // the server switches voice: app/util/audio/handoverPlayer.ts. Own sounds.
  const handoverPlayerRef = useRef<HandoverPlayer | null>(null);
  // Playback volume of the reply's voice (app/util/audio/voiceVolume.ts):
  // from play_stream, corrected by a `fillers` event after a failover.
  const replyVolumeRef = useRef(1);
  // --- ⬆️ END NEW REFS ⬆️ ---

  // (awaitPlaybackWorkletDrain function is unchanged)

  // (isPlaybackSuccess function is unchanged)

  // (checkHeadsetConnected function is unchanged)
  const checkHeadsetConnected = async (): Promise<boolean> => {
    return isHeadsetConnected();
  };

  useEffect(() => {
    componentMountedRef.current = true;
    return () => {
      componentMountedRef.current = false;
    };
  }, []);

  // --- ⬇️ MODIFIED: `updateHeadsetStatus` with prompt control ⬇️ ---
  const updateHeadsetStatus = async (
    shouldShowPrompt = false,
  ): Promise<boolean> => {
    if (Platform.OS !== "web") {
      const connected = await checkHeadsetConnected();
      setHeadsetConnected(connected);
      // Set status based on connection AND call state
      if (!connected && audioState.current === "IDLE") {
        setStatus("PLEASE CONNECT YOUR HEADPHONES");
        if (shouldShowPrompt) setShowHeadsetPrompt(true); // Only show if requested
      } else if (connected && audioState.current === "IDLE") {
        setStatus("Press to start call");
        setShowHeadsetPrompt(false);
      }
      return connected;
    } else {
      // Web is always "connected"
      setHeadsetConnected(true);
      if (audioState.current === "IDLE") {
        setStatus("Press to start call");
      }
      return true;
    }
  };
  // --- ⬆️ END OF MODIFICATION ⬆️ ---

  const clearTimerRef = (
    ref: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
  ) => {
    if (ref.current) {
      clearTimeout(ref.current);
      ref.current = null;
    }
  };

  const clearCallSafetyTimeouts = () => {
    clearTimerRef(wsConnectTimeoutRef);
    clearTimerRef(callReadyTimeoutRef);
    clearTimerRef(audioStartTimeoutRef);
  };

  const sendClientTrace = (stage: string, details: Record<string, unknown>) => {
    if (ws.current?.readyState !== WebSocket.OPEN) {
      return;
    }

    ws.current.send(
      JSON.stringify({
        type: "client_trace",
        stage,
        ...details,
      }),
    );
  };

  const getFillerPlayer = () => {
    if (!fillerPlayerRef.current) {
      fillerPlayerRef.current = new FillerPlayer(
        async (uri) => {
          const sound = new Audio.Sound();
          await sound.loadAsync({ uri }, { shouldPlay: false });
          return sound;
        },
        ({ fillerIndex, waitedMs, reason }) =>
          sendClientTrace("filler_played", { fillerIndex, waitedMs, source: reason }),
      );
    }
    return fillerPlayerRef.current;
  };

  const getHandoverPlayer = () => {
    if (!handoverPlayerRef.current) {
      handoverPlayerRef.current = new HandoverPlayer(
        async (uri) => {
          const sound = new Audio.Sound();
          await sound.loadAsync({ uri }, { shouldPlay: false });
          return sound;
        },
        ({ jobId, reason, waitedMs, played }) => {
          // Releases the held reply on the server. Not sent when the server
          // stopped the line itself (stop_playback, call end).
          if (shouldAckHandover(reason) && ws.current?.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ type: "handover_complete", jobId, reason }));
          }
          sendClientTrace("handover_played", { jobId, waitedMs, reason, source: played ? "played" : "not_played" });
        },
      );
    }
    return handoverPlayerRef.current;
  };

  /** The caller's turn ended (user_text isFinal): a filler may play after a short delay. */
  const startFillerWait = () => {
    clearTimerRef(fillerTimerRef);
    fillerTurnEndedAtRef.current = Date.now();
    fillerPlayedThisWaitRef.current = false;
    fillerUserSpokeRef.current = false;
    fillerReplyStartingRef.current = false;
    fillerTimerRef.current = setTimeout(() => {
      fillerTimerRef.current = null;
      const player = fillerPlayerRef.current;
      if (
        !player ||
        !shouldStartFiller({
          now: Date.now(),
          turnEndedAt: fillerTurnEndedAtRef.current,
          playbackState: callPlaybackStateRef.current,
          replyStarting: fillerReplyStartingRef.current || hasStartedPlaying.current,
          playedThisWait: fillerPlayedThisWaitRef.current,
          userSpokeSinceTurnEnd: fillerUserSpokeRef.current,
          fillerCount: player.count,
          stopping: isStopping.current,
          handoverActive: !!handoverPlayerRef.current?.isActive(),
        })
      ) {
        return;
      }
      fillerPlayedThisWaitRef.current = true;
      void player.play();
    }, FILLER_START_DELAY_MS);
  };

  /** No filler may start until the caller's next turn ends. */
  const endFillerWait = () => {
    clearTimerRef(fillerTimerRef);
    fillerTurnEndedAtRef.current = null;
  };

  const clearMissedSpeechCue = (resetCount = false) => {
    clearTimerRef(missedSpeechTimeoutRef);
    setMissedSpeechCueVisible(false);
    if (resetCount) {
      setMissedSpeechCueCount(0);
    }
  };

  const markBackendSpeechProgress = () => {
    clearMissedSpeechCue();
  };

  const isMicCaptureReady = () =>
    audioState.current === "STARTED" &&
    !isMutedRef.current &&
    (Platform.OS === "web" || micStream.current !== null);

  const calculatePcmRms = (buffer: ArrayBuffer) => {
    const totalSamples = Math.floor(buffer.byteLength / 2);
    if (totalSamples <= 0) {
      return 0;
    }

    const view = new DataView(buffer);
    const sampleBudget = Math.min(400, totalSamples);
    const stride = Math.max(1, Math.floor(totalSamples / sampleBudget));
    let sumSquares = 0;
    let count = 0;

    for (let sampleIndex = 0; sampleIndex < totalSamples; sampleIndex += stride) {
      const sample = view.getInt16(sampleIndex * 2, true) / 32768;
      sumSquares += sample * sample;
      count += 1;
    }

    return count > 0 ? Math.sqrt(sumSquares / count) : 0;
  };

  const updateMicVisualLevel = (rms: number) => {
    if (visualCallStateRef.current !== "user_listening") {
      return;
    }

    const now = Date.now();
    if (now - lastMicVisualUpdateAtRef.current < MIC_LEVEL_UPDATE_INTERVAL_MS) {
      return;
    }
    lastMicVisualUpdateAtRef.current = now;

    const normalizedLevel = Math.max(
      0,
      Math.min(1, (rms - 0.01) / 0.11),
    );

    Animated.timing(micLevelAnim, {
      toValue: normalizedLevel,
      duration: 80,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();

    clearTimerRef(micLevelDecayTimeoutRef);
    micLevelDecayTimeoutRef.current = setTimeout(() => {
      micLevelDecayTimeoutRef.current = null;
      Animated.timing(micLevelAnim, {
        toValue: 0,
        duration: MIC_LEVEL_DECAY_MS,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    }, 160);
  };

  const getPcmArrayBufferFromChunk = (chunk: unknown) => {
    if (typeof chunk === "string") {
      return base64ToArrayBuffer(chunk);
    }

    if (chunk instanceof ArrayBuffer) {
      return chunk;
    }

    const maybeView = chunk as ArrayBufferView | null;
    if (
      maybeView &&
      maybeView.buffer instanceof ArrayBuffer &&
      typeof maybeView.byteOffset === "number" &&
      typeof maybeView.byteLength === "number"
    ) {
      return maybeView.buffer.slice(
        maybeView.byteOffset,
        maybeView.byteOffset + maybeView.byteLength,
      );
    }

    return null;
  };

  const scheduleMissedSpeechWatchdog = (speechAt: number) => {
    clearTimerRef(missedSpeechTimeoutRef);
    missedSpeechTimeoutRef.current = setTimeout(() => {
      missedSpeechTimeoutRef.current = null;
      if (
        isStopping.current ||
        callPlaybackStateRef.current !== "user_listening" ||
        lastLocalSpeechAtRef.current !== speechAt
      ) {
        return;
      }

      setMissedSpeechCueVisible(true);
      setMissedSpeechCueCount((count) => count + 1);
    }, MISSED_SPEECH_WATCHDOG_MS);
  };

  const markLocalSpeechDetected = (source: "web" | "native") => {
    if (
      isStopping.current ||
      isMutedRef.current ||
      callPlaybackStateRef.current !== "user_listening"
    ) {
      return;
    }

    const now = Date.now();
    if (now - lastLocalSpeechAtRef.current < LOCAL_SPEECH_COOLDOWN_MS) {
      return;
    }

    lastLocalSpeechAtRef.current = now;
    setMissedSpeechCueVisible(false);
    scheduleMissedSpeechWatchdog(now);

    const playbackCompletedAt = lastPlaybackCompletedAtRef.current;
    if (playbackCompletedAt && now - playbackCompletedAt < 1800) {
      sendClientTrace("post_playback_speech_detected", {
        source,
        msAfterPlaybackComplete: now - playbackCompletedAt,
      });
    }
  };

  const detectLocalSpeechFromPcm = (
    buffer: ArrayBuffer,
    source: "web" | "native",
  ) => {
    const fillerWatching =
      fillerTurnEndedAtRef.current !== null ||
      !!fillerPlayerRef.current?.isPlaying() ||
      !!handoverPlayerRef.current?.isActive();
    if (callPlaybackStateRef.current !== "user_listening" && !fillerWatching) {
      return;
    }

    const rms = calculatePcmRms(buffer);
    if (fillerWatching && rms >= LOCAL_SPEECH_RMS_THRESHOLD) {
      // The caller is speaking again: no filler now, and a playing one stops.
      // A playing handover line stops too (and is acked, so the held reply is
      // released; the server's barge-in logic decides what happens to it).
      fillerUserSpokeRef.current = true;
      fillerPlayerRef.current?.stop("user_speech");
      handoverPlayerRef.current?.stop("user_speech");
    }
    if (callPlaybackStateRef.current !== "user_listening") {
      return;
    }

    updateMicVisualLevel(rms);
    if (rms >= LOCAL_SPEECH_RMS_THRESHOLD) {
      markLocalSpeechDetected(source);
    }
  };

  const transitionToUserReadyAfterPlayback = (
    playbackCompletedAt: number,
    attempt = 0,
  ) => {
    lastPlaybackCompletedAtRef.current = playbackCompletedAt;
    clearTimerRef(postPlaybackReadyTimeoutRef);
    isMicActive.current = true;

    postPlaybackReadyTimeoutRef.current = setTimeout(() => {
      postPlaybackReadyTimeoutRef.current = null;
      if (isStopping.current) {
        return;
      }

      if (!isMicCaptureReady() && attempt < 5) {
        transitionToUserReadyAfterPlayback(playbackCompletedAt, attempt + 1);
        return;
      }

      const playbackCompleteToUserReadyMs = Date.now() - playbackCompletedAt;
      syncUserListeningState();
      sendClientTrace("playback_complete_to_user_ready", {
        playbackCompleteToUserReadyMs,
        micCaptureReady: isMicCaptureReady(),
      });
    }, POST_PLAYBACK_READY_DELAY_MS);
  };

  const scheduleWsConnectTimeout = () => {
    clearTimerRef(wsConnectTimeoutRef);
    wsConnectTimeoutRef.current = setTimeout(() => {
      if (
        isStopping.current ||
        audioState.current !== "STARTED" ||
        ws.current?.readyState !== WebSocket.CONNECTING
      ) {
        return;
      }

      console.error("[WS] Timed out while opening call socket.");
      setStatus("Connection timed out");
      endCall();
    }, WS_CONNECT_TIMEOUT_MS);
  };

  const scheduleCallReadyTimeout = () => {
    clearTimerRef(callReadyTimeoutRef);
    callReadyTimeoutRef.current = setTimeout(() => {
      if (isStopping.current || callReadyRef.current) {
        return;
      }

      console.error("[Call] Timed out waiting for AI session readiness.");
      setStatus("AI setup timed out");
      endCall();
    }, CALL_READY_TIMEOUT_MS);
  };

  const clearCallReadyTimeout = () => {
    clearTimerRef(callReadyTimeoutRef);
  };

  const scheduleAudioStartTimeout = (sequence: number) => {
    clearTimerRef(audioStartTimeoutRef);
    audioStartTimeoutRef.current = setTimeout(() => {
      if (
        isStopping.current ||
        sequence !== playSeq.current ||
        hasStartedPlaying.current
      ) {
        return;
      }

      console.error("[Audio] Timed out waiting for agent playback to start.");
      setStatus("Audio failed to start");
      endCall();
    }, AUDIO_START_TIMEOUT_MS);
  };

  const clearAudioStartTimeout = () => {
    clearTimerRef(audioStartTimeoutRef);
  };

  const resetThinkingTelemetry = () => {
    clearTimerRef(thinkingLabelTimeoutRef);
    agentPreparingStartedAtRef.current = null;
    thinkingVisibleAtRef.current = null;
  };

  const scheduleThinkingLabel = () => {
    clearTimerRef(thinkingLabelTimeoutRef);
    if (!agentPreparingStartedAtRef.current) {
      return;
    }

    thinkingLabelTimeoutRef.current = setTimeout(() => {
      thinkingLabelTimeoutRef.current = null;
      if (
        isStopping.current ||
        callPlaybackStateRef.current !== "agent_preparing" ||
        hasStartedPlaying.current
      ) {
        return;
      }

      thinkingVisibleAtRef.current = Date.now();
      setStatus("Thinking...");
    }, THINKING_LABEL_DELAY_MS);
  };

  const syncCallPlaybackState = (
    nextState: CallPlaybackState,
    nextStatus?: string,
  ) => {
    const previousState = callPlaybackStateRef.current;
    callPlaybackStateRef.current = nextState;
    setCallPlaybackState(nextState);
    switch (nextState) {
      case "user_listening":
        resetThinkingTelemetry();
        setIsAgentAudioPlaying(false);
        setTurn("user");
        setStatus(nextStatus ?? "");
        break;
      case "agent_preparing":
        clearMissedSpeechCue();
        setIsAgentAudioPlaying(false);
        setTurn("agent");
        if (previousState !== "agent_preparing") {
          agentPreparingStartedAtRef.current = Date.now();
          thinkingVisibleAtRef.current = null;
          scheduleThinkingLabel();
        }
        if (nextStatus) {
          setStatus(nextStatus);
        }
        break;
      case "agent_playing":
        clearMissedSpeechCue();
        clearTimerRef(thinkingLabelTimeoutRef);
        setIsAgentAudioPlaying(true);
        setTurn("agent");
        setStatus(nextStatus ?? "Agent is speaking...");
        break;
      case "interrupting":
        resetThinkingTelemetry();
        setIsAgentAudioPlaying(false);
        setTurn("user");
        setStatus(nextStatus ?? "");
        break;
      case "ending":
        resetThinkingTelemetry();
        setIsAgentAudioPlaying(false);
        setTurn(null);
        setStatus(nextStatus ?? "Ending call...");
        break;
      case "technical_difficulty":
        resetThinkingTelemetry();
        setIsAgentAudioPlaying(false);
        setTurn(null);
        setStatus(nextStatus ?? "Technical difficulty");
        break;
      case "connecting":
      default:
        resetThinkingTelemetry();
        setIsAgentAudioPlaying(false);
        setTurn(null);
        setStatus(nextStatus ?? "Connecting...");
        break;
    }
  };

  const syncUserListeningState = (nextStatus = "") => {
    syncCallPlaybackState("user_listening", nextStatus);
  };

  const syncAgentPreparingState = (nextStatus?: string) => {
    syncCallPlaybackState("agent_preparing", nextStatus);
  };

  const syncAgentSpeakingState = (nextStatus = "Agent is speaking...") => {
    syncCallPlaybackState("agent_playing", nextStatus);
  };

  const dismissIdleWarning = () => {
    if (!idleWarningVisible) {
      return;
    }

    setIdleWarningVisible(false);
    setIdleCountdown(null);
    if (idleCountdownRef.current) {
      clearInterval(idleCountdownRef.current);
      idleCountdownRef.current = null;
    }
  };

  // The "I'm still here" answer to the idle warning: close it and tell the
  // server to keep the call open.
  const stayOnline = () => {
    dismissIdleWarning();
    try {
      ws.current?.send(JSON.stringify({ type: "stay_online" }));
      callDebugLog("[WS] Sent stay_online");
    } catch {}
  };

  const resetPlaybackLifecycleRefs = (clearPlaybackIds = true) => {
    currentPlaybackDurationMsRef.current = null;
    currentPlaybackStartedAtMsRef.current = null;
    playbackStartedAckSentRef.current = false;
    if (clearPlaybackIds) {
      currentPlaybackJobIdRef.current = null;
      currentPlaybackResponseIdRef.current = null;
    }
  };

  const getPlaybackProgressMs = (positionMillis?: number | null) => {
    if (typeof positionMillis === "number" && Number.isFinite(positionMillis)) {
      return positionMillis;
    }
    if (currentPlaybackStartedAtMsRef.current) {
      return Math.max(0, Date.now() - currentPlaybackStartedAtMsRef.current);
    }
    return 0;
  };

  const sendPlaybackLifecycleEvent = (
    type: "playback_started" | "playback_interrupted" | "playback_complete",
    extra: Record<string, unknown> = {},
  ) => {
    if (
      !voiceCallV1EnabledRef.current &&
      type !== "playback_complete"
    ) {
      return;
    }

    if (!ws.current || ws.current.readyState !== WebSocket.OPEN) {
      return;
    }

    const jobId = currentPlaybackJobIdRef.current;
    if (!jobId) {
      return;
    }

    try {
      ws.current.send(
        JSON.stringify({
          type,
          jobId,
          responseId: currentPlaybackResponseIdRef.current,
          durationMs: currentPlaybackDurationMsRef.current,
          ...extra,
        }),
      );
    } catch (error) {
      console.warn("[WS] Failed to send playback lifecycle event:", error);
    }
  };

  const acknowledgePlaybackStarted = async (
    playbackStatus?: {
      durationMillis?: number;
      positionMillis?: number;
    } | null,
  ) => {
    if (playbackStartedAckSentRef.current) {
      return;
    }

    if (
      typeof playbackStatus?.durationMillis === "number" &&
      Number.isFinite(playbackStatus.durationMillis)
    ) {
      currentPlaybackDurationMsRef.current = playbackStatus.durationMillis;
    }

    playbackStartedAckSentRef.current = true;
    endFillerWait();
    currentPlaybackStartedAtMsRef.current = Date.now();
    agentAudioStartedRef.current = true;
    clearAudioStartTimeout();
    const thinkingVisible = thinkingVisibleAtRef.current !== null;
    const thinkingVisibleMs = thinkingVisible
      ? Math.max(0, Date.now() - thinkingVisibleAtRef.current!)
      : 0;
    syncAgentSpeakingState();
    sendPlaybackLifecycleEvent("playback_started", {
      startedAtClientMs: currentPlaybackStartedAtMsRef.current,
      thinkingVisible,
      thinkingVisibleMs,
    });
  };

  const sendPlaybackInterrupted = (reason: string, playedMs?: number | null) => {
    sendPlaybackLifecycleEvent("playback_interrupted", {
      reason,
      playedMs: getPlaybackProgressMs(playedMs ?? null),
    });
  };

  const sendPlaybackComplete = (playedMs?: number | null) => {
    sendPlaybackLifecycleEvent("playback_complete", {
      playedMs: getPlaybackProgressMs(playedMs ?? null),
    });
  };

  const cancelPendingAgentPlayback = (clearPlaybackIds = true) => {
    playSeq.current += 1;
    clearAudioStartTimeout();
    if (forcedStartTimeoutRef.current) {
      clearTimeout(forcedStartTimeoutRef.current);
      forcedStartTimeoutRef.current = null;
    }
    playLock.current = false;
    hasStartedPlaying.current = false;
    resetPlaybackLifecycleRefs(clearPlaybackIds);
    setIsAgentAudioPlaying(false);
  };

  // (cleanupAudio function is unchanged)
  const cleanupAudio = async () => {
    callId.current += 1; // Increment call ID to invalidate handlers
    isStopping.current = true; // Set stopping flag
    clearCallSafetyTimeouts();
    clearTimerRef(echoWarningTimerRef);
    setEchoWarningVisible(false);
    resetThinkingTelemetry();
    clearMissedSpeechCue(true);
    clearTimerRef(postPlaybackReadyTimeoutRef);
    clearTimerRef(visualStateTimerRef);
    clearTimerRef(micLevelDecayTimeoutRef);
    visualCallStateRef.current = "connecting";
    setVisualCallState("connecting");
    micLevelAnim.stopAnimation();
    micLevelAnim.setValue(0);
    await stopNativeRingtone(); // Stop ringtone if playing

    callDebugLog("Cleaning up audio state for new call...");
    pendingChunks.current = []; // Clear web pending chunks
    outgoingMicBuffer.current = []; // Clear web outgoing buffer
    if (finalFallbackId.current) {
      // Clear web final_done fallback timer
      clearTimeout(finalFallbackId.current);
      finalFallbackId.current = null;
    }

    // --- START: Combined Cleanup ---

    // 1. Clean up Mic Stream/Worklets
    if (Platform.OS === "ios" || Platform.OS === "android") {
      // Native: Destroy InputAudioStream
      if (micStream.current) {
        callDebugLog("Destroying micStream on cleanup...");
        try {
          // Check if destroy exists before calling
          if (typeof micStream.current.destroy === "function") {
            micStream.current.destroy();
          } else {
            console.warn("micStream.destroy() method not found.");
          }
        } catch (e) {
          console.warn("Failed to destroy micStream:", e);
        }
        micStream.current = null; // Clear the ref
      }
    } else {
      // Web: Disconnect and nullify worklets and context
      if (resamplerNode.current) {
        try {
          (resamplerNode.current.port as any).onmessage = null; // Remove listener
          resamplerNode.current.disconnect();
        } catch {}
        resamplerNode.current = null;
      }
      if (playbackNode.current) {
        try {
          (playbackNode.current.port as any).onmessage = null; // Remove listener
          playbackNode.current.disconnect();
        } catch {}
        playbackNode.current = null;
      }
      if (audioContext.current) {
        try {
          await audioContext.current.close();
        } catch {} // Close context
        audioContext.current = null;
      }
      resamplerPortOnMessageHandler.current = null; // Clear web handler ref
    }

    // Filler clips belong to the call that is ending.
    endFillerWait();
    const fillerPlayer = fillerPlayerRef.current;
    fillerPlayerRef.current = null;
    void fillerPlayer?.dispose();
    const handoverPlayer = handoverPlayerRef.current;
    handoverPlayerRef.current = null;
    void handoverPlayer?.dispose();

    // 2. Clean up expo-av PLAYBACK Sound Object (using soundRef)
    const soundToUnload = soundRef.current; // Get from ref
    soundRef.current = null; // Clear ref
    setSound(null); // Clear state

    if (soundToUnload) {
      callDebugLog("[Audio] Cleaning up sound object via soundRef.");
      try {
        soundToUnload.setOnPlaybackStatusUpdate(null); // Detach listener
        await soundToUnload.stopAsync(); // Attempt to stop first
      } catch (e) {
        console.warn(
          "[Audio] Error stopping sound during cleanup (might be unloaded):",
          e,
        );
      }
      try {
        await soundToUnload.unloadAsync(); // Use unloadAsync
        callDebugLog(
          "[Audio] Sound object unloaded successfully during cleanup.",
        );
      } catch (e) {
        console.warn("[Audio] Error unloading sound during cleanup:", e);
      }
    }

    // 3. Reset Locks and Refs
    playSeq.current += 1;
    playLock.current = false; // Reset lock on cleanup
    hasStartedPlaying.current = false;
    resetPlaybackLifecycleRefs();
    lastPlayedUrl.current = null;
    lastPlayTimestamp.current = 0;
    setIsAgentAudioPlaying(false);
    // isLoadingSound.current = false; // (If you were still using this)

    // --- End Combined Cleanup ---

    // Reset Audio Mode to allow other apps' audio
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false, // Recording disallowed after call
        playsInSilentModeIOS: true,
        interruptionModeIOS: InterruptionModeIOS.MixWithOthers, // Allow others
        interruptionModeAndroid: InterruptionModeAndroid.DuckOthers, // Allow others
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false, // Don't keep audio active when app backgrounds after call
      });
      callDebugLog("[Audio Mode] Reset after call cleanup.");
    } catch (e) {
      console.warn("Failed to reset audio mode:", e);
    }
  };

  // --- ⬇️ MODIFIED: `useEffect` simplified ⬇️ ---
  useEffect(() => {
    callPlaybackStateRef.current = callPlaybackState;
  }, [callPlaybackState]);

  useEffect(() => {
    updateHeadsetStatus(false); // Check status but don't popup yet
    return () => {
      try {
        ws.current?.close();
      } catch {}
      stopRingTone();
      cleanupAudio();
      // Clear timer on unmount
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
      // Remaining pending timers — their callbacks are state-guarded, but none
      // should survive the widget.
      clearCallSafetyTimeouts();
      clearTimerRef(thinkingLabelTimeoutRef);
      clearTimerRef(missedSpeechTimeoutRef);
      clearTimerRef(forcedStartTimeoutRef);
      if (idleCountdownRef.current) {
        clearInterval(idleCountdownRef.current);
        idleCountdownRef.current = null;
      }
      // The presence heartbeat was the one timer this teardown missed. It is
      // started on ws.onopen and otherwise cleared ONLY inside endCall(), so
      // any unmount that bypasses endCall orphaned it forever: "Save & Finish"
      // mid-call flips isDone and swaps this widget for the report screen
      // without ending the call, and so does the limit-reached path. Each
      // orphan keeps firing every 10s into a closed socket — silently, because
      // its send() throws into a bare catch — and retains the whole widget
      // closure graph (audio contexts, sound objects) with it.
      if (presenceIntervalRef.current) {
        clearInterval(presenceIntervalRef.current);
        presenceIntervalRef.current = null;
      }
    };
  }, []);
  // --- ⬆️ END OF MODIFICATION ⬆️ ---

  // --- ⬇️ ADDED: useEffect to sync showTips state to ref ⬇️ ---
  useEffect(() => {
    showTipsRef.current = showTips;
  }, [showTips]);
  // --- ⬆️ END OF MODIFICATION ⬆️ ---

  // (Ringtone functions are unchanged)
  const startRingTone = () => {
    if (Platform.OS !== "web") {
      startNativeRingtone();
      return;
    }
    if (ringIntervalRef.current) return;
    const ctx = new (
      window.AudioContext || (window as any).webkitAudioContext
    )();
    ringAudioCtxRef.current = ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    ringGainRef.current = gain;
    const playBeep = () => {
      try {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = 540;
        o.connect(gain);
        const now = ctx.currentTime;
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.25, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        o.start(now);
        o.stop(now + 0.21);
        ringOscillatorsRef.current.push(o);
        setTimeout(() => {
          const idx = ringOscillatorsRef.current.indexOf(o);
          if (idx !== -1) ringOscillatorsRef.current.splice(idx, 1);
        }, 300);
      } catch (e) {
        console.warn("Ring beep error", e);
      }
    };
    playBeep();
    setTimeout(playBeep, 200);
    const id = window.setInterval(() => {
      playBeep();
      setTimeout(playBeep, 200);
    }, 800);
    ringIntervalRef.current = id as unknown as number;
  };
  const stopRingTone = () => {
    if (Platform.OS !== "web") {
      stopNativeRingtone();
      return;
    }
    if (ringIntervalRef.current) {
      clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    try {
      ringOscillatorsRef.current.forEach((o) => {
        try {
          o.disconnect();
          o.stop();
        } catch {}
      });
    } catch {}
    ringOscillatorsRef.current = [];
    if (ringGainRef.current) {
      try {
        ringGainRef.current.disconnect();
      } catch {}
      ringGainRef.current = null;
    }
    if (ringAudioCtxRef.current) {
      try {
        ringAudioCtxRef.current.close();
      } catch {}
      ringAudioCtxRef.current = null;
    }
  };
  const startNativeRingtone = async () => {
    if (nativeRingtoneRef.current) {
      try {
        const status = await nativeRingtoneRef.current.getStatusAsync();
        if (status.isLoaded && status.isPlaying) return;
      } catch {}
    }
    if (nativeRingtoneLoading.current) return;
    nativeRingtoneLoading.current = true;
    try {
      const sound = new Audio.Sound();
      if (ringtoneAsset) {
        await sound.loadAsync(ringtoneAsset, {
          shouldPlay: true,
          isLooping: true,
          volume: 0.15, // Extremely subtle, modern ring volume
        });
      } else if (ringtoneUri) {
        await sound.loadAsync(
          { uri: ringtoneUri },
          { shouldPlay: true, isLooping: true, volume: 0.15 },
        );
      } else {
        console.warn("No native ringtone asset or uri provided.");
        nativeRingtoneLoading.current = false;
        return;
      }
      nativeRingtoneRef.current = sound;
      await nativeRingtoneRef.current.playAsync();
      await nativeRingtoneRef.current.setIsLoopingAsync(true);
    } catch (e) {
      console.warn("Failed to start native ringtone:", e);
    } finally {
      nativeRingtoneLoading.current = false;
    }
  };
  const stopNativeRingtone = async () => {
    try {
      if (nativeRingtoneRef.current) {
        try {
          const st = await nativeRingtoneRef.current.getStatusAsync();
          if (st.isLoaded && st.isPlaying) {
            await nativeRingtoneRef.current.stopAsync();
          }
        } catch {}
        try {
          await nativeRingtoneRef.current.unloadAsync();
        } catch {}
        nativeRingtoneRef.current = null;
      }
    } catch (e) {
      console.warn("Error stopping native ringtone:", e);
    }
  };

  // (sendChunk function is unchanged)

  // (startAudioCapture function is unchanged, already includes mute check)
  const startAudioCapture = async (): Promise<boolean> => {
    callDebugLog("Starting audio capture...");

    // --- Web Platform Logic ---
    if (Platform.OS === "web") {
      callDebugLog("Setting up Web Audio capture...");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        const ctx = new (
          window.AudioContext || (window as any).webkitAudioContext
        )();
        audioContext.current = ctx;

        // ... (Worklet adding logic is unchanged) ...
        const resamplerBlob = new Blob(
          [
            RESAMPLER_WORKLET_CODE.replace(
              /\$\{DEFAULT_SAMPLE_RATE\}/g,
              String(DEFAULT_SAMPLE_RATE),
            ),
          ],
          { type: "application/javascript" },
        );
        const resamplerUrl = URL.createObjectURL(resamplerBlob);
        await ctx.audioWorklet.addModule(resamplerUrl);
        URL.revokeObjectURL(resamplerUrl);

        const playbackBlob = new Blob([PLAYBACK_WORKLET_CODE], {
          type: "application/javascript",
        });
        const playbackUrl = URL.createObjectURL(playbackBlob);
        await ctx.audioWorklet.addModule(playbackUrl);
        URL.revokeObjectURL(playbackUrl);

        const source = ctx.createMediaStreamSource(stream);
        const resampler = new AudioWorkletNode(ctx, "resampler-processor");
        resamplerNode.current = resampler;
        const playback = new AudioWorkletNode(ctx, "playback-processor", {
          numberOfOutputs: 1,
          outputChannelCount: [1],
        });
        playbackNode.current = playback;
        playback.connect(ctx.destination);
        // ... (Playback worklet init and message handling is unchanged) ...
        const myCallId = callId.current;
        try {
          playback.port.postMessage({
            cmd: "init",
            playbackRate: 0.92,
            thresholdSamples: Math.floor(
              (JITTER_BUFFER_MS / 1000) * ctx.sampleRate,
            ),
            fadeSamples: Math.max(
              1,
              Math.floor((FADE_MS / 1000) * ctx.sampleRate),
            ),
          });
        } catch (e) {
          console.warn("Error initializing playback worklet:", e);
        }
        playback.port.onmessage = (ev) => {
          if (myCallId !== callId.current) return;
          const d = ev.data;
          if (!d || !d.cmd) return;
          if (d.cmd === "drain") {
            callDebugLog("playback worklet drained");
          } else if (d.cmd === "final_done") {
            callDebugLog("playback worklet final_done", d);
            if (finalFallbackId.current) {
              clearTimeout(finalFallbackId.current);
              finalFallbackId.current = null;
            }
            const playbackCompletedAt = Date.now();
            // Notify backend that playback finished naturally
            try {
              sendPlaybackComplete();
              resetPlaybackLifecycleRefs();
            } catch {}
            transitionToUserReadyAfterPlayback(playbackCompletedAt);
          }
        };
        if (pendingChunks.current.length > 0) {
          pendingChunks.current.forEach((ab) => {
            if (myCallId === callId.current) {
              try {
                playback.port.postMessage({ cmd: "chunk", buffer: ab }, [ab]);
              } catch (e) {
                /* handle */
              }
            }
          });
          pendingChunks.current = [];
        }

        // --- MUTE CHECK ADDED HERE ---
        resamplerPortOnMessageHandler.current = (ev) => {
          if (myCallId !== callId.current || isMutedRef.current) return; // <-- MUTE CHECK
          const pcmArrayBuffer = ev.data as ArrayBuffer;
          const ab = pcmArrayBuffer.slice(0);
          detectLocalSpeechFromPcm(ab, "web");

          if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            try {
              ws.current.send(ab);
            } catch (e) {
              console.warn("WS send error (web), buffering:", e);
              outgoingMicBuffer.current.push(ab);
              if (outgoingMicBuffer.current.length > MAX_OUTGOING_CHUNKS)
                outgoingMicBuffer.current.shift();
            }
          } else {
            outgoingMicBuffer.current.push(ab);
            if (outgoingMicBuffer.current.length > MAX_OUTGOING_CHUNKS)
              outgoingMicBuffer.current.shift();
          }
        };
        resampler.port.onmessage = resamplerPortOnMessageHandler.current;
        // ... (Audio graph connection logic is unchanged) ...
        const preFilter = ctx.createBiquadFilter();
        preFilter.type = "lowpass";
        preFilter.frequency.value = Math.min(
          12000,
          Math.max(6000, ctx.sampleRate / 2 - 1000),
        );
        source.connect(preFilter);
        preFilter.connect(resampler);
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;
        resampler.connect(silentGain);
        silentGain.connect(ctx.destination);

        callDebugLog("Web Audio Worklets started successfully.");
        return true;
      } catch (error) {
        console.error("Failed to start web audio capture:", error);
        setStatus("Mic error: " + (error as Error).message);
        return false;
      }

      // --- Native Platform Logic ---
    } else {
      callDebugLog(
        "Starting audio capture with @dr.pogodin/react-native-audio...",
      );
      try {
        // Simulators can't reliably test native microphone via @dr.pogodin/react-native-audio
        const isEmulator = await DeviceInfo.isEmulator();
        if (isEmulator && Platform.OS === "ios") {
          console.warn(
            "Simulator detected: Bypassing native mic capture to prevent permission crash.",
          );
          // We still return true so the call can proceed, even if the user can't speak natively
          return true;
        }

        const { granted } = await Audio.requestPermissionsAsync();
        if (!granted) {
          // Flagged so the generic "Mic setup failed" in startCall cannot
          // replace this with something nobody can act on.
          micDeniedRef.current = true;
          setMicDenied(true);
          setStatus(MIC_DENIED_TEXT);
          console.error("Mic permission denied");
          return false;
        }
        callDebugLog("Mic permissions granted.");

        if (micStream.current) {
          callDebugLog("Destroying previous micStream instance...");
          try {
            micStream.current.destroy();
          } catch (e) {
            console.warn("Error destroying previous micStream:", e);
          }
          micStream.current = null;
          await new Promise((resolve) => setTimeout(resolve, 100));
        }

        callDebugLog(
          "Creating new InputAudioStream with potentially smaller buffer...",
        );
        const stream = new InputAudioStream(
          AUDIO_SOURCES.VOICE_RECOGNITION || AUDIO_SOURCES.MIC,
          sampleRate,
          CHANNEL_CONFIGS.MONO,
          AUDIO_FORMATS.PCM_16BIT,
          Math.max(2048, Math.floor(sampleRate * 0.1)),
          true,
        );

        stream.addErrorListener((error) => {
          console.error("InputAudioStream error:", error);
          setStatus("Mic stream error.");
        });

        // --- MUTE CHECK ADDED HERE ---
        stream.addChunkListener((chunkBase64) => {
          if (isMutedRef.current) return; // <-- MUTE CHECK
          if (
            callPlaybackStateRef.current === "user_listening" ||
            fillerTurnEndedAtRef.current !== null ||
            fillerPlayerRef.current?.isPlaying() ||
            handoverPlayerRef.current?.isActive()
          ) {
            try {
              const pcmBuffer = getPcmArrayBufferFromChunk(chunkBase64);
              if (pcmBuffer) {
                detectLocalSpeechFromPcm(pcmBuffer, "native");
              }
            } catch (error) {
              console.warn("Failed to inspect native mic energy:", error);
            }
          }

          if (ws.current && ws.current.readyState === WebSocket.OPEN) {
            try {
              ws.current.send(chunkBase64);
            } catch (sendError) {
              console.error("WebSocket send error:", sendError);
            }
          }
        });

        callDebugLog("Starting InputAudioStream...");
        await stream.start();
        micStream.current = stream;
        callDebugLog("Native mic stream (@dr.pogodin) started successfully.");
        return true;
      } catch (error) {
        console.error("Failed to start native audio capture:", error);
        setStatus("Mic error: " + (error as Error).message);
        return false;
      }
    }
  };

  // One start at a time. The flag is set before the first await so a second
  // tap in the same moment is turned away (see startInFlightRef).
  const startCall = async () => {
    if (startInFlightRef.current) {
      console.warn("[State] Ignoring startCall, a start is already running");
      return;
    }
    startInFlightRef.current = true;
    try {
      await startCallUnguarded();
    } finally {
      startInFlightRef.current = false;
    }
  };

  /**
   * Program calls: hang up while the call is still connecting. Before the
   * activity has started there is nothing to undo, so startCall stops at its
   * next step. After it has started, endCall closes the socket and reports a
   * call with no reason and no agent audio, which the screen aborts with a
   * refund: nothing is charged.
   */
  const cancelConnecting = () => {
    cancelRequestedRef.current = true;
    setIsConnecting(false);
    stopRingTone();
    if (audioState.current === "STARTED") {
      void endCall();
    }
  };

  // --- ⬇️ MODIFIED: `startCall` headset check ⬇️ ---
  const startCallUnguarded = async () => {
    if (audioState.current !== "IDLE") {
      console.warn(
        `[State] Ignoring startCall, state is ${audioState.current}`,
      );
      return;
    }

    if (!websocketUrl) {
      console.error("[Call] Missing websocketUrl for AI call.");
      setStatus("Call service unavailable");
      return;
    }

    // OUT OF CALLS BEFORE HEADPHONES (H1). Only on a fresh tap: not after the
    // pre-call screen was passed (that tap already ran it), not for autoStart.
    if (
      !callGatePassedRef.current &&
      !autoStart &&
      (await runBeforeCallGate(onBeforeCallGateRef.current))
    ) {
      return;
    }

    if (Platform.OS !== "web") {
      if (callGatePassedRef.current) {
        callGatePassedRef.current = false;
      } else if (autoStart) {
        // The screen that answered the call already ran the gate. Only catch
        // a headset unplugged in between.
        const connected = await updateHeadsetStatus(false);
        if (!connected) {
          callDebugLog(
            "[Headset] No headset connected — blocking AI call start.",
          );
          setStatus("PLEASE CONNECT YOUR HEADPHONES");
          setShowHeadsetPrompt(true);
          return;
        }
      } else {
        // Headphones first, then volume, in one screen shown at most once.
        const gate = await evaluateCallGate();
        if (gate !== "ok") {
          callDebugLog(`[CallGate] ${gate} — showing the pre-call screen.`);
          if (gate === "need_headset") {
            setStatus("PLEASE CONNECT YOUR HEADPHONES");
          }
          setShowHeadsetPrompt(true);
          return;
        }
      }
    }

    callDebugLog("[State] Setting state to STARTING");
    audioState.current = "STARTING";
    setIsConnecting(true);
    userEndedRef.current = false;
    cancelRequestedRef.current = false;
    micDeniedRef.current = false;
    setMicDenied(false);

    callId.current += 1;
    isStopping.current = false;
    pendingChunks.current = [];
    outgoingMicBuffer.current = [];

    syncCallPlaybackState("connecting", "Preparing audio...");

    // --- NEW: Reset UI State ---
    setCallDuration(0); // Reset timer
    setIsMuted(false); // Ensure not muted
    isMutedRef.current = false;
    setSuggestedResponses([]); // <-- ADDED: Clear suggestions
    setShowNotificationDot(false); // <-- ADDED: Clear notification dot
    setIdleWarningVisible(false);
    setIdleCountdown(null);
    setCallEndReason(null);
    setIsCallEndAckInProgress(false);
    setCallEndAckFailed(false);
    callEndReasonRef.current = null;
    callReadyRef.current = false;
    agentAudioStartedRef.current = false;
    setIsAgentAudioPlaying(false);
    setMaxCallDurationMs(null);
    clearCallSafetyTimeouts();
    clearMissedSpeechCue(true);
    clearTimerRef(postPlaybackReadyTimeoutRef);
    clearTimerRef(visualStateTimerRef);
    clearTimerRef(micLevelDecayTimeoutRef);
    visualCallStateRef.current = "connecting";
    setVisualCallState("connecting");
    micLevelAnim.stopAnimation();
    micLevelAnim.setValue(0);
    lastLocalSpeechAtRef.current = 0;
    lastPlaybackCompletedAtRef.current = null;
    if (idleCountdownRef.current) {
      clearInterval(idleCountdownRef.current);
      idleCountdownRef.current = null;
    }
    // --- END NEW UI State ---

    try {
      const isEmulator =
        Platform.OS === "ios" ? await DeviceInfo.isEmulator() : false;
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: !isEmulator,
        playsInSilentModeIOS: true,
        staysActiveInBackground: true,
        interruptionModeIOS: InterruptionModeIOS.MixWithOthers,
        interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
        shouldDuckAndroid: false,
        playThroughEarpieceAndroid: false,
      });
      callDebugLog("[Audio Mode] Set for active call.");
    } catch (e) {
      console.error("Failed to set audio mode for call:", e);
      setStatus("Audio setup failed.");
      audioState.current = "IDLE";
      setIsConnecting(false);
      return;
    }

    if (Platform.OS === "web") {
      startRingTone();
    } else {
      startNativeRingtone();
    }
    setStatus("Calling..."); // Update UI

    const captureStarted = await startAudioCapture();
    if (!captureStarted || cancelRequestedRef.current) {
      if (!captureStarted) {
        console.error(
          "[startCall] startAudioCapture FAILED. Aborting call start.",
        );
        // A refused permission has already said what to do about it.
        if (!micDeniedRef.current) setStatus("Mic setup failed"); // Update UI
      }
      audioState.current = "IDLE";
      setIsConnecting(false);
      await cleanupAudio();
      return;
    }

    callDebugLog("[startCall] Audio capture started successfully (or is web).");
    audioState.current = "STARTED";

    setStatus("Starting activity...");
    const startedId = await onCallStartRef.current?.();

    if (cancelRequestedRef.current) {
      // Cancelled while the activity was starting. endCall has already torn
      // the call down, but it ran before the screen knew this id, so report
      // the end again: the screen aborts the activity with a refund.
      if (startedId) {
        void Promise.resolve(
          onCallEnd?.({ reason: null, shouldComplete: false }),
        ).catch((error) => {
          console.warn("Error handling cancelled call:", error);
        });
      }
      return;
    }

    if (!startedId) {
      console.error(
        "[startCall] Failed to start activity (Stamina?). Aborting.",
      );
      setStatus("Failed to start activity");
      audioState.current = "IDLE";
      setIsConnecting(false);
      await cleanupAudio();
      return;
    }

    syncCallPlaybackState("connecting", "Connecting...");
    ws.current = new WebSocket(websocketUrl);
    ws.current.binaryType = "arraybuffer";
    scheduleWsConnectTimeout();

    ws.current.onopen = async () => {
      stopRingTone();
      clearTimerRef(wsConnectTimeoutRef);
      scheduleCallReadyTimeout();
      syncCallPlaybackState("connecting", "Connected to AI");
      setIsCalling(true);
      setIsConnecting(false);
      onCallConnected?.();
      // onCallStart?.(); // REMOVED: Activity is started before WS connection

      // --- NEW: Start Timer ---
      if (callTimerRef.current) clearInterval(callTimerRef.current);
      callTimerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
      // --- END NEW Timer ---

      const timezone = Localization.getCalendars()[0].timeZone || "UTC";
      const authToken = await SecureStore.getItemAsync(
        SECURE_KEYS_NAME.SW_APP_JWT_KEY,
      );

      echoWarningShownRef.current = false;
      ws.current?.send(
        JSON.stringify({
          type: "join",
          userId,
          practiceActivityId: startedId, // Use the ID returned from onCallStart
          clientTimezone: timezone,
          authToken,
          takeYourTime,
          // Tells the server this app plays filler clips and the handover
          // line; without it the server never holds a reply for a handover.
          // `echoWarning`: shows "Turn your volume down a little." on an
          // `echo_warning` message.
          clientFeatures: { fillers: true, handover: true, echoWarning: true },
        }),
      );

      // Presence heartbeat (Phase D): tells the backend this call screen is
      // foregrounded with a live mic, so a silent block reads as "present,
      // just slow" rather than "stepped away" (PhoneCallConfig's
      // presence-aware idle windows — already built server-side, this is
      // the piece that makes isUserPresent() ever return true). ~10s cadence
      // matches PhoneCallConfig.PRESENCE_TTL_MS's 20s window with margin.
      if (presenceIntervalRef.current) clearInterval(presenceIntervalRef.current);
      presenceIntervalRef.current = setInterval(() => {
        try {
          ws.current?.send(JSON.stringify({ type: "presence" }));
        } catch {}
      }, 10000);
    };

    ws.current.onmessage = async (msg) => {
      if (isStopping.current) return;
      // (This logic is unchanged, but handleControlMessage is modified)
      try {
        if (typeof msg.data === "string") {
          let parsed;
          try {
            parsed = JSON.parse(msg.data);
            callDebugLog(`[WS MESSAGE REACHED FRONTEND] Type: ${parsed?.type}`);
            if (parsed.type === "agent_speaking") {
              syncAgentPreparingState();
              // setIsAgentSpeaking(true); // This state is not defined in the original code
            } else if (parsed.type === "agent_listening") {
              // This case is handled by handleControlMessage's 'turn: user'
            }
            handleControlMessage(parsed);
          } catch (jsonError) {
            if (Platform.OS !== "web") {
              console.warn(
                "[WS] Received string data on native, assuming base64 audio chunk - This part needs implementation if backend sends base64.",
              );
            } else {
              console.warn(
                "[WS] Received non-JSON string data on web:",
                msg.data.substring(0, 50) + "...",
              );
            }
          }
        } else {
          if (Platform.OS === "web") {
            handleAudioChunkFromServer(msg.data);
          } else {
            console.warn(
              "[WS] Received unexpected binary data on native platform.",
            );
          }
        }
      } catch (e) {
        console.warn("WS onmessage processing error:", e);
      }
    };

    ws.current.onclose = (event) => {
      clearCallSafetyTimeouts();
      callDebugLog(`[WS] WebSocket closed: ${event.code} ${event.reason}`);
      if (!callReadyRef.current && event.reason) {
        const normalizedReason = event.reason.toLowerCase();
        if (
          normalizedReason.includes("unauthorized") ||
          normalizedReason.includes("forbidden")
        ) {
          setStatus("Please sign in again");
        } else if (normalizedReason.includes("validation")) {
          setStatus("Call validation failed");
        } else if (normalizedReason.includes("missing")) {
          setStatus("Call setup failed");
        }
      }
      // If the goodbye TTS is still loading or playing, defer cleanup to didJustFinish.
      // Check both soundRef (audio loaded & playing) and playLock (audio is loading via loadAsync).
      const isAudioActive = soundRef.current || playLock.current;
      if (callEndReasonRef.current && isAudioActive) {
        callDebugLog(
          "[WS] Socket closed but goodbye audio still active — deferring cleanup to didJustFinish.",
        );
        // Detach WS handlers so nothing else fires
        if (ws.current) {
          ws.current.onmessage = null;
          ws.current.onclose = null;
          ws.current.onerror = null;
        }
        ws.current = null;
        return;
      }
      endCall();
    };

    ws.current.onerror = (err) => {
      clearCallSafetyTimeouts();
      console.error("WebSocket error:", err);
      // If goodbye audio is loading or playing, let it finish
      const isAudioActive = soundRef.current || playLock.current;
      if (callEndReasonRef.current && isAudioActive) {
        callDebugLog(
          "[WS] Socket error but goodbye audio still active — deferring cleanup.",
        );
        if (ws.current) {
          ws.current.onmessage = null;
          ws.current.onclose = null;
          ws.current.onerror = null;
        }
        ws.current = null;
        return;
      }
      setStatus("Connection error");
      endCall();
    };
  };
  // --- ⬆️ END OF MODIFICATION ⬆️ ---

  /**
   * ANSWERING AN INCOMING CALL.
   *
   * The first call rings rather than waiting to be dialled, so by the time this
   * widget mounts the user has already pressed Answer. Connecting on mount is
   * what keeps that one gesture meaning what it looks like it means.
   *
   * The ref guard matters: `startCall` bails on a non-IDLE state, but a
   * StrictMode double-invoke would still fire two starts in the same tick and
   * each one creates a practice activity server-side. On a once-ever call the
   * second would be billed.
   */
  const autoStartFiredRef = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStartFiredRef.current) return;
    autoStartFiredRef.current = true;
    void startCall();
    // Mount-only by design: this answers the call that is already ringing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  // --- ⬇️ MODIFIED: `endCall` order of operations ⬇️ ---
  const endCall = async () => {
    if (audioState.current === "STOPPING" || audioState.current === "IDLE") {
      callDebugLog(`[State] Ignoring endCall, state is ${audioState.current}`);
      return;
    }
    callDebugLog("[State] Setting state to STOPPING");
    audioState.current = "STOPPING";
    isStopping.current = true;
    endFillerWait();
    fillerPlayerRef.current?.stop();
    handoverPlayerRef.current?.stop();
    clearCallSafetyTimeouts();
    clearMissedSpeechCue();
    clearTimerRef(postPlaybackReadyTimeoutRef);
    clearTimerRef(visualStateTimerRef);
    clearTimerRef(micLevelDecayTimeoutRef);
    micLevelAnim.stopAnimation();
    micLevelAnim.setValue(0);

    // --- NEW: Stop Timer ---
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    // --- END NEW Timer ---

    if (presenceIntervalRef.current) {
      clearInterval(presenceIntervalRef.current);
      presenceIntervalRef.current = null;
    }

    stopRingTone();
    setIsCalling(false);
    setIsConnecting(false);
    let endReason = callEndReasonRef.current;
    // A PROGRAM CALL THAT DROPPED. No reason from the server, no hang-up, no
    // cancel, still mounted, and the agent had spoken: the line went, the
    // user did not end it. In the library this still counts as done (below).
    // In a program it asks instead, so a day is never ticked by a dead line.
    if (
      inProgram &&
      endReason === null &&
      !userEndedRef.current &&
      !cancelRequestedRef.current &&
      agentAudioStartedRef.current &&
      componentMountedRef.current
    ) {
      endReason = "dropped";
      callEndReasonRef.current = endReason;
      setCallEndReason(endReason);
    }
    if (
      currentPlaybackJobIdRef.current &&
      (playLock.current || soundRef.current || playbackStartedAckSentRef.current)
    ) {
      sendPlaybackInterrupted("user_end_call");
    }
    if (endReason === "technical_difficulty") {
      syncCallPlaybackState("technical_difficulty", "Technical difficulty");
    } else {
      syncCallPlaybackState("ending", "Ending call...");
    }
    resetPlaybackLifecycleRefs();
    const shouldComplete =
      endReason === "limit_reached" ||
      (agentAudioStartedRef.current &&
        endReason !== "technical_difficulty" &&
        endReason !== "idle_timeout" &&
        // Program drop: the user chooses (see `onDroppedChoice`).
        endReason !== "dropped" &&
        // A crisis-ended call is never "completed" — showing the effort/
        // accuracy rating modal right after a self-harm disclosure would be
        // tone-deaf, and the backend already refunds this call's credit
        // unconditionally (WalletService "crisis_refund"). This also routes
        // it through the SAME abort path as technical_difficulty below
        // (reason !== "technical_difficulty" && reason !== null means the FE
        // won't ask for a second refund — the backend's is authoritative).
        endReason !== "crisis");
    void Promise.resolve(
      onCallEnd?.({
        reason: endReason,
        shouldComplete,
      }),
    ).catch((error) => {
      console.warn("Error handling call end:", error);
    });
    setShowNotificationDot(false);
    setIdleWarningVisible(false);
    setIdleCountdown(null);
    if (idleCountdownRef.current) {
      clearInterval(idleCountdownRef.current);
      idleCountdownRef.current = null;
    }
    // If the backend sent a call_ended reason, show the modal after cleanup
    if (endReason) {
      // Keep callEndReason in state so the modal renders;
      // do NOT clear it here — it's cleared when the user dismisses the modal.
      callDebugLog(
        `[EndCall] Server-initiated disconnect, reason: ${endReason}`,
      );
    }

    try {
      if (ws.current) {
        ws.current.onmessage = null;
        ws.current.onclose = null;
        ws.current.onerror = null;
        try {
          ws.current.send(JSON.stringify({ type: "end_call" }));
        } catch {}
        try {
          ws.current.close();
        } catch {}
      }
    } catch (e) {
      console.warn("Error closing ws:", e);
    }
    ws.current = null;

    try {
      playbackNode.current?.port.postMessage({ cmd: "flushImmediate" });
    } catch {}

    await cleanupAudio();

    // --- SWAPPED ORDER ---
    callDebugLog("[State] Setting state to IDLE");
    audioState.current = "IDLE";
    updateHeadsetStatus(); // <-- Call this AFTER setting state to IDLE
    // --- END SWAP ---

    // Reset duration for UI
    setCallDuration(0);
    callReadyRef.current = false;
    agentAudioStartedRef.current = false;
  };
  // --- ⬆️ END OF MODIFICATION ⬆️ ---

  // (base64ToArrayBuffer function is unchanged)
  function base64ToArrayBuffer(base64: string) {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  // (handleAudioChunkFromServer function is unchanged)
  const handleAudioChunkFromServer = async (data: any) => {
    if (isStopping.current) {
      return;
    }
    if (Platform.OS === "web") {
      const pcmBuffer =
        typeof data === "string" ? base64ToArrayBuffer(data) : data;
      const ab = pcmBuffer.slice(0);
      if (playbackNode.current) {
        try {
          playbackNode.current.port.postMessage({ cmd: "chunk", buffer: ab }, [
            ab,
          ]);
        } catch (e) {
          try {
            playbackNode.current.port.postMessage({
              cmd: "chunk",
              buffer: ab.slice(0),
            });
          } catch (err) {
            console.warn("deliver chunk failed", err);
          }
        }
      } else {
        pendingChunks.current.push(ab);
      }
    }
  };

  // --- ⬇️ MODIFIED: `handleControlMessage` updated ⬇️ ---
  const handleControlMessage = async (data: any) => {
    switch (data.type) {
      case "deepgram_ready":
        stopRingTone();
        clearCallReadyTimeout();
        callReadyRef.current = true;
        voiceCallV1EnabledRef.current = data.voiceCallV1Enabled !== false;
        syncUserListeningState("AI is ready");
        if (data.maxCallDurationMs) {
          setMaxCallDurationMs(data.maxCallDurationMs);
          callDebugLog(`[Cost Control] maxCallDurationMs set to ${data.maxCallDurationMs}`);
        }
        break;

      case "turn":
        if (data.turn === "agent") {
          markBackendSpeechProgress();
          stopRingTone();
          syncAgentPreparingState();
        } else if (data.turn === "user") {
          markBackendSpeechProgress();
          syncUserListeningState();
          callDebugLog("[Mic] Activating mic via 'turn: user' command.");
          isMicActive.current = true;
          setSuggestedResponses([]); // <-- ADDED: Clear old suggestions
          setShowNotificationDot(false); // <-- ADDED: Clear dot
          dismissIdleWarning();
        }
        break;

      case "text":
        // Agent transcript is intentionally hidden in the call UI.
        break;

      case "user_text":
        // User transcript is intentionally hidden in the call UI.
        // We still use this event as a reliable signal that the user spoke.
        markBackendSpeechProgress();
        dismissIdleWarning();
        // A final transcript means the server ended the caller's turn (in
        // "Take your time" mode, only after "I'm done"): a filler may follow.
        if (data.isFinal === true) {
          startFillerWait();
        }
        break;

      case "echo_warning":
        // The mic keeps hearing the call. A calm line of text, once per call.
        if (shouldShowEchoWarning(echoWarningShownRef.current)) {
          echoWarningShownRef.current = true;
          setEchoWarningVisible(true);
          clearTimerRef(echoWarningTimerRef);
          echoWarningTimerRef.current = setTimeout(() => {
            echoWarningTimerRef.current = null;
            setEchoWarningVisible(false);
          }, ECHO_WARNING_VISIBLE_MS);
          sendClientTrace("echo_warning_shown", {});
        }
        break;

      case "fillers": {
        // Clips in the voice that is speaking; [] = this voice has none.
        const urls: string[] = Array.isArray(data.urls)
          ? data.urls.filter((u: unknown): u is string => typeof u === "string")
          : [];
        const fillerPlayer = getFillerPlayer();
        fillerPlayer.setVolume(voiceVolumeOrDefault(data.volume));
        void fillerPlayer
          .setUrls(urls.map(normalizePlayableStreamUrl))
          .catch((e) => console.warn("[Filler] preload failed:", e));
        // The voice that really speaks may not be the one play_stream
        // expected (the provider failed over): correct the reply's volume.
        const correctedVolume = volumeCorrection(replyVolumeRef.current, data.volume);
        if (correctedVolume !== null) {
          replyVolumeRef.current = correctedVolume;
          void soundRef.current?.setVolumeAsync(correctedVolume).catch(() => {});
        }
        // This voice's handover line, ready in case its provider fails later.
        if (typeof data.handoverUrl === "string" && data.handoverUrl) {
          void getHandoverPlayer().preload(normalizePlayableStreamUrl(data.handoverUrl));
        }
        break;
      }

      case "handover": {
        // The voice changes on the next line: the OLD voice says its
        // handover line first. The server holds the line until we ack.
        const msg = parseHandoverMessage(data);
        if (!msg) break;
        const player = getHandoverPlayer();
        const arrival = decideHandoverArrival({
          jobId: msg.jobId,
          currentJobId: currentPlaybackJobIdRef.current,
          replyAudioStarted: hasStartedPlaying.current || playbackStartedAckSentRef.current,
          alreadyHandled: player.wasHandled(msg.jobId),
          callActive: !isStopping.current && audioState.current === "STARTED",
        });
        if (arrival !== "play") {
          // Ignored and not acked: the server's hold timeout covers it.
          player.markHandled(msg.jobId);
          if (arrival === "late") sendClientTrace("handover_late", { jobId: msg.jobId });
          break;
        }
        // The reply is held for up to 5 s more: restart the 12 s audio-start
        // timeout so the call is never ended during the hold.
        scheduleAudioStartTimeout(playSeq.current);
        // A filler that has not started yet never will for this reply.
        clearTimerRef(fillerTimerRef);
        void player.play(
          { ...msg, url: normalizePlayableStreamUrl(msg.url) },
          () =>
            fillerPlayerRef.current?.isPlaying()
              ? fillerPlayerRef.current.waitUntilIdle(FILLER_FINISH_TIMEOUT_MS)
              : Promise.resolve(),
        );
        break;
      }

      case "play_stream": {
        callDebugLog("[WS] Received play_stream command.");
        markBackendSpeechProgress();
        clearCallReadyTimeout();
        stopRingTone();
        syncAgentPreparingState();

        // --- ⬇️ ADDED: Set new suggestions & notification dot ⬇️ ---
        if (data.suggestions && data.suggestions.length > 0) {
          setSuggestedResponses(data.suggestions);
          // Only show dot if the panel is currently closed
          // --- ⬇️ MODIFIED: Use ref for current state ⬇️ ---
          if (!showTipsRef.current) {
            setShowNotificationDot(true);
          }
        }
        // --- ⬆️ END OF MODIFICATION ⬆️ ---

        const rawUrl = data.url;
        if (!rawUrl) {
          console.warn("[Audio] play_stream missing url");
          break;
        }
        callReadyRef.current = true;
        currentPlaybackJobIdRef.current =
          typeof data.jobId === "string" ? data.jobId : null;
        currentPlaybackResponseIdRef.current =
          typeof data.responseId === "string" ? data.responseId : null;
        currentPlaybackDurationMsRef.current = null;
        currentPlaybackStartedAtMsRef.current = null;
        playbackStartedAckSentRef.current = false;
        replyVolumeRef.current = voiceVolumeOrDefault(data.volume);
        const urlToPlay = normalizePlayableStreamUrl(rawUrl);
        if (urlToPlay !== rawUrl) {
          callDebugLog(
            "[Audio] play_stream URL rewritten:",
            rawUrl,
            "→",
            urlToPlay,
          );
        }
        const mySeq = ++playSeq.current;
        scheduleAudioStartTimeout(mySeq);
        (async () => {
          playLock.current = true;
          hasStartedPlaying.current = false;
          if (forcedStartTimeoutRef.current) {
            clearTimeout(forcedStartTimeoutRef.current);
            forcedStartTimeoutRef.current = null;
          }
          const prev = soundRef.current;
          soundRef.current = null;
          setSound(null);
          if (prev) {
            try {
              prev.setOnPlaybackStatusUpdate(null);
            } catch {}
            try {
              await prev.stopAsync().catch(() => {});
            } catch {}
            try {
              await prev.unloadAsync().catch(() => {});
            } catch {}
          }
          if (
            isStopping.current ||
            mySeq !== playSeq.current ||
            audioState.current !== "STARTED"
          ) {
            playLock.current = false;
            return;
          }
          const newSound = new Audio.Sound();
          try {
            callDebugLog("[Audio] Attempting to loadAsync from URL:", urlToPlay);

            await newSound.loadAsync(
              { uri: urlToPlay },
              {
                shouldPlay: false,
                progressUpdateIntervalMillis: 200,
                volume: replyVolumeRef.current,
              },
            );
            // Never two sounds at once: no new filler from here on, and a
            // filler that already started plays to its end (or is stopped
            // after FILLER_FINISH_TIMEOUT_MS) before the reply starts.
            fillerReplyStartingRef.current = true;
            clearTimerRef(fillerTimerRef);
            if (fillerPlayerRef.current?.isPlaying()) {
              await fillerPlayerRef.current.waitUntilIdle(FILLER_FINISH_TIMEOUT_MS);
            }
            // Same for the handover line: the new voice starts after it.
            if (handoverPlayerRef.current?.isActive()) {
              await handoverPlayerRef.current.waitUntilIdle(HANDOVER_REPLY_WAIT_MAX_MS);
            }
            if (
              mySeq !== playSeq.current ||
              isStopping.current ||
              audioState.current !== "STARTED"
            ) {
              try {
                await newSound.unloadAsync();
              } catch {}
              playLock.current = false;
              return;
            }
            callDebugLog("[Audio] loadAsync completed successfully.");
            newSound.setOnPlaybackStatusUpdate(async (status) => {
              try {
                if (mySeq !== playSeq.current) return;
                if (!status.isLoaded) {
                  if ((status as any).error) {
                    console.error("[Audio] load error:", (status as any).error);
                  }
                  return;
                }
                if (!status.isPlaying && !hasStartedPlaying.current) {
                  try {
                    hasStartedPlaying.current = true;
                    await newSound.setVolumeAsync(replyVolumeRef.current);
                    if ((newSound as any).setIsMutedAsync) {
                      try {
                        await (newSound as any).setIsMutedAsync(false);
                      } catch {}
                    }
                    callDebugLog("[Audio] Calling playAsync() now...");
                    const playbackStatus = await newSound.playAsync();
                    await acknowledgePlaybackStarted(
                      playbackStatus && playbackStatus.isLoaded
                        ? playbackStatus
                        : null,
                    );
                    callDebugLog("[Audio] playAsync() completed without error.");
                  } catch (e) {
                    console.error("[Audio] Error during playAsync:", e);
                    hasStartedPlaying.current = false;
                    playLock.current = false;
                  }
                }
                if ((status as any).didJustFinish) {
                  clearAudioStartTimeout();
                  callDebugLog("[Audio] playback didJustFinish");
                  if (mySeq === playSeq.current) {
                    const playbackCompletedAt = Date.now();
                    try {
                      await newSound.unloadAsync();
                    } catch {}
                    soundRef.current = null;
                    setSound(null);
                    playLock.current = false;
                    hasStartedPlaying.current = false;
                    sendPlaybackComplete(status.positionMillis);
                    resetPlaybackLifecycleRefs();
                    callDebugLog("[WS] Sent playback_complete");

                    // If this was a server-initiated goodbye, trigger cleanup now
                    if (callEndReasonRef.current) {
                      callDebugLog(
                        `[Audio] Goodbye finished. Triggering deferred endCall (reason: ${callEndReasonRef.current}).`,
                      );
                      endCall();
                      return;
                    }

                    transitionToUserReadyAfterPlayback(playbackCompletedAt);
                    callDebugLog(
                      "[Audio] Transitioned turn back to user after natural playback finish.",
                    );
                  }
                }
              } catch (e) {
                console.warn("[Audio status cb] error:", e);
              }
            });
            soundRef.current = newSound;
            setSound(newSound);
            forcedStartTimeoutRef.current = setTimeout(async () => {
              try {
                forcedStartTimeoutRef.current = null;
                if (mySeq !== playSeq.current || isStopping.current) return;
                const st = await newSound.getStatusAsync();
                if (
                  st.isLoaded &&
                  !st.isPlaying &&
                  !hasStartedPlaying.current
                ) {
                  hasStartedPlaying.current = true;
                  await newSound.setVolumeAsync(replyVolumeRef.current);
                  const playbackStatus = await newSound.playAsync();
                  await acknowledgePlaybackStarted(
                    playbackStatus && playbackStatus.isLoaded
                      ? playbackStatus
                      : null,
                  );
                }
              } catch (e) {
                console.warn("[Audio] forced-start error:", e);
                hasStartedPlaying.current = false;
                playLock.current = false;
              }
            }, 250);
          } catch (e) {
            console.error("[Audio] Failed to create/play sound:", e);
            clearAudioStartTimeout();
            try {
              await newSound.unloadAsync();
            } catch {}
            if (mySeq === playSeq.current) {
              syncUserListeningState("Error playing audio");
            }
            soundRef.current = null;
            setSound(null);
            playLock.current = false;
          }
        })();
        break;
      }

      // (stop_playback case is unchanged)
      case "stop_playback": {
        endFillerWait();
        fillerPlayerRef.current?.stop();
        handoverPlayerRef.current?.stop();
        syncCallPlaybackState("interrupting");
        const soundToStop = soundRef.current;
        soundRef.current = null;
        setSound(null);
        if (soundToStop) {
          callDebugLog("[Audio] Interruption. Stopping playback and unloading.");
          try {
            soundToStop.setOnPlaybackStatusUpdate(null);
          } catch {}
          try {
            const status = await soundToStop.getStatusAsync().catch(() => null);
            if (status && status.isLoaded) {
              sendPlaybackInterrupted("server_stop_playback", status.positionMillis);
            } else {
              sendPlaybackInterrupted("server_stop_playback");
            }
            await soundToStop.stopAsync();
          } catch {}
          try {
            await soundToStop.unloadAsync();
            callDebugLog("[Audio] Sound unloaded due to interruption.");
          } catch (e) {
            console.warn("Error unloading sound during interruption:", e);
          }
        } else {
          callDebugLog(
            "[Audio] Interruption requested, but no sound ref was active.",
          );
          sendPlaybackInterrupted("server_stop_playback");
        }
        cancelPendingAgentPlayback();
        agentAudioStartedRef.current = false;
        syncUserListeningState();
        break;
      }

      case "crisis_resources": {
        // Sent once, right before call_ended{reason:"crisis"}. Must be
        // captured and shown — previously this event was silently discarded
        // here, so the AI would say "I've shared a support resource with
        // you" while nothing ever appeared on screen.
        callDebugLog("[Crisis] crisis_resources received");
        if (data.resource) {
          setCrisisResource(data.resource);
        }
        break;
      }

      case "idle_warning": {
        callDebugLog(
          `[Cost Control] idle_warning received, timeout: ${data.timeout_seconds}s`,
        );
        setIdleWarningVisible(true);
        setIdleCountdown(data.timeout_seconds || 10);
        // Start a local countdown for UI display
        if (idleCountdownRef.current) {
          clearInterval(idleCountdownRef.current);
        }
        let remaining = data.timeout_seconds || 10;
        idleCountdownRef.current = setInterval(() => {
          remaining -= 1;
          setIdleCountdown(remaining);
          if (remaining <= 0) {
            if (idleCountdownRef.current) {
              clearInterval(idleCountdownRef.current);
              idleCountdownRef.current = null;
            }
            setIdleWarningVisible(false);
          }
        }, 1000);
        break;
      }

      case "call_ended": {
        callDebugLog(
          `[Cost Control] call_ended received, reason: ${data.reason}`,
        );
        clearCallSafetyTimeouts();
        endFillerWait();
        fillerPlayerRef.current?.stop();
        handoverPlayerRef.current?.stop();
        if (data.message) {
          setStatus(data.message);
        }
        // Store reason in both state and ref so endCall (triggered by onclose)
        // can access it even if state hasn't flushed yet.
        setCallEndReason(data.reason);
        callEndReasonRef.current = data.reason;
        setIsAgentAudioPlaying(false);
        if (data.reason === "technical_difficulty") {
          syncCallPlaybackState(
            "technical_difficulty",
            data.message || "Technical difficulty",
          );
        } else {
          syncCallPlaybackState("ending", "Ending call...");
        }
        dismissIdleWarning();
        // Do NOT call endCall() or ws.close() here.
        // The backend will close the socket; onclose will trigger endCall.
        break;
      }

      default:
        break;
    }
  };

  // (toggleMute function is unchanged)
  const toggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next; // Update ref for async listeners
      callDebugLog("Mute set to:", next);
      return next;
    });
  };

  // --- ⬇️ ADDED: New handler for tips button ⬇️ ---
  const toggleTips = () => {
    // If we are about to open the panel (i.e., showTips is currently false)
    if (!showTips) {
      setShowNotificationDot(false);
    }
    setShowTips((prev) => !prev);
  };

  // Take-your-time toggle: only meaningful BEFORE a call starts (it's sent
  // once, in the join payload) — mid-call it's display-only, since the
  // backend reads it exactly once at join.
  /** How long the status line holds the answer before going back to normal. */
  const TOGGLE_HINT_MS = 2500;

  const toggleTakeYourTime = () => {
    if (isCalling) return;
    const next = !takeYourTime;
    setTakeYourTime(next);
    // Found. The pulse never comes back, on this or any later call.
    markTakeYourTimeTried();

    // Say what the press DID, in the slot that already holds "Ready to
    // Connect" — both directions, because "off" is the state that ends
    // somebody's turn while they are still trying to get a word out, and that
    // deserves saying out loud just as much.
    if (toggleHintTimerRef.current) clearTimeout(toggleHintTimerRef.current);
    setToggleHint(
      next ? "Silence won't end your turn" : "A pause will end your turn",
    );
    toggleHintTimerRef.current = setTimeout(
      () => setToggleHint(null),
      TOGGLE_HINT_MS,
    );
  };

  useEffect(
    () => () => {
      if (toggleHintTimerRef.current) clearTimeout(toggleHintTimerRef.current);
    },
    [],
  );

  // Motion is the whole hint, so it has to be the thing that degrades: with
  // reduce-motion on there is no pulse at all, and discovery falls back to the
  // accessibility label, which already reads "Take your time — silence won't
  // end the call" to a screen reader.
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (!cancelled) setReduceMotion(enabled);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    // Pre-call only — mid-call the slot holds a different control entirely,
    // and a call in progress is the worst possible time to be drawing the eye
    // to a button that cannot be pressed.
    const shouldPulse = !takeYourTimeTried && !isCalling && !reduceMotion && onScreen;
    if (!shouldPulse) {
      takeYourTimePulse.stopAnimation();
      takeYourTimePulse.setValue(1);
      return;
    }

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(takeYourTimePulse, {
          toValue: 0.45,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(takeYourTimePulse, {
          toValue: 1,
          duration: 1100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    pulse.start();
    return () => {
      pulse.stop();
      takeYourTimePulse.setValue(1);
    };
  }, [takeYourTimeTried, isCalling, reduceMotion, onScreen, takeYourTimePulse]);

  // "I'm done" — the explicit hand-over the backend needs in take-your-time
  // mode, where silence never ends a turn on its own (PhoneCallConfig /
  // index.ts's takeYourTimeMode branch reads WsEventType.END_OF_TURN).
  const sendEndOfTurn = () => {
    try {
      ws.current?.send(JSON.stringify({ type: "end_of_turn" }));
      callDebugLog("[WS] Sent end_of_turn");
    } catch {}
  };
  // --- ⬆️ END OF MODIFICATION ⬆️ ---

  // Headset enforcement now happens inside `startCall` so we can surface
  // the modal prompt instead of silently disabling the action.

  // The backend's scenario glyph, so the orb matches the caller rather than being
  // generic — sanitised, because an unknown name renders a literal "?" here.
  const orbIconName = callerGlyph(scenarioIcon, "robot");

  // --- ⬇️ ADDED: Modernized Animation for Visualizer ⬇️ ---
  const ripple1 = useRef(new Animated.Value(0)).current;
  const ripple2 = useRef(new Animated.Value(0)).current;
  const ripple3 = useRef(new Animated.Value(0)).current;
  const suggestionBadgePulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    clearTimerRef(visualStateTimerRef);

    const nextVisualState = callPlaybackState;
    const currentVisualState = visualCallStateRef.current;
    if (nextVisualState === currentVisualState) {
      return;
    }

    const applyVisualState = () => {
      visualCallStateRef.current = nextVisualState;
      setVisualCallState(nextVisualState);

      if (nextVisualState === "interrupting") {
        visualInterruptStartedAtRef.current = Date.now();
      } else if (nextVisualState !== "user_listening") {
        visualInterruptStartedAtRef.current = null;
        clearTimerRef(micLevelDecayTimeoutRef);
        Animated.timing(micLevelAnim, {
          toValue: 0,
          duration: MIC_LEVEL_DECAY_MS,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }).start();
      }
    };

    const scheduleVisualState = (delayMs: number) => {
      visualStateTimerRef.current = setTimeout(() => {
        visualStateTimerRef.current = null;
        applyVisualState();
      }, delayMs);
    };

    if (currentVisualState === "interrupting") {
      const interruptElapsedMs =
        Date.now() - (visualInterruptStartedAtRef.current ?? Date.now());
      const remainingMs = Math.max(
        0,
        VISUAL_INTERRUPT_MIN_MS - interruptElapsedMs,
      );
      scheduleVisualState(remainingMs);
    } else if (
      nextVisualState === "agent_playing" ||
      nextVisualState === "interrupting" ||
      nextVisualState === "ending" ||
      nextVisualState === "technical_difficulty" ||
      nextVisualState === "connecting"
    ) {
      applyVisualState();
    } else if (nextVisualState === "user_listening") {
      scheduleVisualState(VISUAL_USER_LISTENING_DELAY_MS);
    } else if (nextVisualState === "agent_preparing") {
      scheduleVisualState(120);
    }

    return () => {
      clearTimerRef(visualStateTimerRef);
    };
  }, [callPlaybackState, micLevelAnim]);

  const isListeningPlaybackState = visualCallState === "user_listening";
  const isAgentSpeakingPlaybackState = visualCallState === "agent_playing";
  const isAgentPreparingPlaybackState = visualCallState === "agent_preparing";
  const isInterruptingPlaybackState = visualCallState === "interrupting";
  const isTerminalPlaybackState =
    visualCallState === "ending" ||
    visualCallState === "technical_difficulty";
  const isUserVisualPrimary =
    isListeningPlaybackState || isInterruptingPlaybackState;
  const isAgentVisualPrimary = isAgentSpeakingPlaybackState;
  const shouldShowRipple =
    isListeningPlaybackState ||
    isAgentSpeakingPlaybackState ||
    isInterruptingPlaybackState ||
    missedSpeechCueVisible;
  const isUserMicRipple =
    isListeningPlaybackState &&
    !missedSpeechCueVisible &&
    !isInterruptingPlaybackState;
  const rippleTint = isAgentSpeakingPlaybackState
    ? withAlpha(colors.action.primary, 0.35)
    : missedSpeechCueVisible
      ? withAlpha(colors.accent.info, 0.38)
    : withAlpha(colors.accent.info, 0.28);

  const getUserMicRippleOpacity = (index: number) => {
    if (index === 0) {
      return micLevelAnim.interpolate({
        inputRange: [0, 0.08, 1],
        outputRange: [0.05, 0.42, 0.78],
        extrapolate: "clamp",
      });
    }
    if (index === 1) {
      return micLevelAnim.interpolate({
        inputRange: [0, 0.34, 0.62, 1],
        outputRange: [0, 0, 0.36, 0.68],
        extrapolate: "clamp",
      });
    }
    return micLevelAnim.interpolate({
      inputRange: [0, 0.62, 0.84, 1],
      outputRange: [0, 0, 0.34, 0.62],
      extrapolate: "clamp",
    });
  };

  useEffect(() => {
    const createRipple = (anim: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 3000,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
    };

    const r1 = createRipple(ripple1, 0);
    const r2 = createRipple(ripple2, 1000);
    const r3 = createRipple(ripple3, 2000);

    if (shouldShowRipple && onScreen) {
      r1.start();
      r2.start();
      r3.start();
    } else {
      r1.stop();
      r2.stop();
      r3.stop();
      ripple1.setValue(0);
      ripple2.setValue(0);
      ripple3.setValue(0);
    }
    return () => {
      r1.stop();
      r2.stop();
      r3.stop();
    };
  }, [ripple1, ripple2, ripple3, shouldShowRipple, onScreen]);

  useEffect(() => {
    if (!showNotificationDot || !onScreen) {
      suggestionBadgePulse.stopAnimation();
      suggestionBadgePulse.setValue(0);
      return;
    }

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(suggestionBadgePulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(suggestionBadgePulse, {
          toValue: 0,
          duration: 700,
          easing: Easing.in(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    pulse.start();
    return () => {
      pulse.stop();
    };
  }, [showNotificationDot, onScreen, suggestionBadgePulse]);

  // --- ⬇️ ADDED: Call Button Expansion & Slide Up Animation ⬇️ ---
  const callBtnScale = useRef(new Animated.Value(1)).current;
  const callBtnTranslateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isCalling) {
      Animated.parallel([
        Animated.spring(callBtnScale, {
          toValue: 1.15, // Expand slightly
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.spring(callBtnTranslateY, {
          toValue: -16, // Slide up
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(callBtnScale, {
          toValue: 1, // Reset size
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.spring(callBtnTranslateY, {
          toValue: 0, // Reset position
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isCalling]);
  // --- ⬆️ END ADDED ⬆️ ---

  const agentRestingSlotStyle = isAgentPreparingPlaybackState
    ? styles.orbSlotPreparing
    : isUserVisualPrimary
      ? styles.orbSlotBackRight
      : styles.orbSlotBackLeft;
  const userRestingSlotStyle =
    isAgentVisualPrimary || isAgentPreparingPlaybackState
      ? styles.orbSlotBackLeft
      : styles.orbSlotBackRight;

  const agentOrbSlotStyle = [
    styles.orbSlot,
    isAgentVisualPrimary ? styles.orbSlotPrimary : agentRestingSlotStyle,
    isTerminalPlaybackState && styles.orbSlotDimmed,
  ];

  const userOrbSlotStyle = [
    styles.orbSlot,
    isUserVisualPrimary ? styles.orbSlotPrimary : userRestingSlotStyle,
    isTerminalPlaybackState && styles.orbSlotDimmed,
  ];

  const userFallbackText =
    missedSpeechCueVisible && missedSpeechCueCount >= 2
      ? "Could you say that again?"
      : "";
  // Program calls show the connecting state, because the call button is the
  // way to cancel it there and the user must see what they would cancel.
  const showConnecting = inProgram && isConnecting;
  // Pre-call, the toggle's answer borrows this slot for a couple of seconds.
  // Borrowing rather than adding is the point: the line is already here, and
  // already reserving its height, so nothing appears and nothing shifts.
  const visibleStatus = isCalling
    ? userFallbackText || status
    : showConnecting
      ? status
      : micDenied
        ? MIC_DENIED_TEXT
        : toggleHint || "Ready to Connect";

  const callEndModalVisible =
    callEndReason !== null && !isCalling && crisisResource === null;

  // The message box fades out after its reason is cleared ("Try again" after
  // a drop clears it at once). Without this it showed the default text, "ended
  // due to inactivity", for the length of the fade. The box keeps the last
  // reason it was opened with.
  const lastEndReasonRef = useRef(callEndReason);
  if (callEndReason !== null) lastEndReasonRef.current = callEndReason;
  const shownEndReason = callEndReason ?? lastEndReasonRef.current;

  /** Runs the queued step once, whichever signal arrives first. */
  const flushAfterModal = (
    ref: React.MutableRefObject<(() => void) | null>,
  ) => {
    const fn = ref.current;
    ref.current = null;
    fn?.();
  };
  /**
   * Queue `fn` for after a Modal closes. On iOS `onDismiss` runs it; the timer
   * is only a floor in case that event never comes, so the user is never left
   * on a screen that ignores the press.
   */
  const queueAfterModal = (
    ref: React.MutableRefObject<(() => void) | null>,
    fn: () => void,
  ) => {
    ref.current = fn;
    if (Platform.OS === "ios") {
      setTimeout(() => flushAfterModal(ref), 700);
    }
  };
  useEffect(() => {
    if (Platform.OS !== "ios" && !showHeadsetPrompt) {
      flushAfterModal(afterHeadsetModalRef);
    }
  }, [showHeadsetPrompt]);
  useEffect(() => {
    if (Platform.OS !== "ios" && !callEndModalVisible) {
      flushAfterModal(afterEndModalRef);
    }
  }, [callEndModalVisible]);

  /** Program drop: "Try again" or "Finish" on the dropped message. */
  const handleDroppedChoice = async (choice: "retry" | "finish") => {
    setIsCallEndAckInProgress(true);
    setCallEndAckFailed(false);
    try {
      await onDroppedChoice?.(choice);
      if (componentMountedRef.current) {
        // Dial again only once this message has gone (see afterEndModalRef).
        if (choice === "retry") {
          queueAfterModal(afterEndModalRef, () => void startCall());
        }
        setCallEndReason(null);
        callEndReasonRef.current = null;
      }
    } catch (error) {
      console.warn("Error handling dropped call:", error);
      if (componentMountedRef.current) setCallEndAckFailed(true);
    } finally {
      if (componentMountedRef.current) {
        setIsCallEndAckInProgress(false);
      }
    }
  };
  const suggestionBadgeCount = Math.min(suggestedResponses.length, 9);
  const suggestionBadgeScale = suggestionBadgePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });
  const suggestionBadgeOpacity = suggestionBadgePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.86, 1],
  });

  // --- ⬇️ MODIFIED: Render function updated ⬇️ ---
  return (
    <View style={styles.container}>
      {/* Headphone Status Indicator (Top Center) */}
      {!isCalling && (
        <View style={styles.headphoneIndicator}>
          <Icon
            name={icons.headphones}
            size={size.iconInline}
            // The per-scheme cuts, not the fill hues. `accent.success` measures
            // 1.67:1 on the light `surface.material` pill — and this icon is the
            // only thing telling you whether a call can start.
            color={
              headsetConnected
                ? colors.accentText.success
                : colors.accentText.danger
            }
          />
          <Text
            style={{
              color: colors.text.secondary,
              fontSize: 12,
              fontFamily: fonts.medium,
              fontWeight: "500",
            }}
          >
            {headsetConnected ? "Headset Ready" : "No Headset"}
          </Text>
        </View>
      )}

      {/* Call Duration Timer (Top Right) */}
      {isCalling && maxCallDurationMs && (
        <View style={{
          position: 'absolute',
          top: 16,
          right: 24,
          backgroundColor: Math.max(0, maxCallDurationMs / 1000 - callDuration) < 30 ? colors.accent.danger : withAlpha(colors.surface.default, 0.2),
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6
        }}>
          <Icon name={icons.duration} size={size.iconXs} color={Math.max(0, maxCallDurationMs / 1000 - callDuration) < 30 ? colors.text.inverse : colors.text.primary} />
          <Text style={{
            color: Math.max(0, maxCallDurationMs / 1000 - callDuration) < 30 ? colors.text.inverse : colors.text.primary,
            fontFamily: fonts.bold,
            fontSize: 14
          }}>
            {Math.floor(Math.max(0, maxCallDurationMs / 1000 - callDuration) / 60).toString().padStart(2, '0')}:{Math.floor(Math.max(0, maxCallDurationMs / 1000 - callDuration) % 60).toString().padStart(2, '0')}
          </Text>
        </View>
      )}

      {/* Spacer to push content center */}
      <View style={{ flex: 1 }} />

      {/* --- VISUALIZER AREA --- */}
      <View style={styles.visualizerContainer}>
        <View style={styles.dualOrbStage}>
          {/* Animated Ripples sit behind whichever orb is visually primary. */}
          {shouldShowRipple && (
            <View style={styles.rippleLayer} pointerEvents="none">
              {[ripple1, ripple2, ripple3].map((anim, index) => (
                <Animated.View
                  key={`ripple-${index}`}
                  style={[
                    styles.rippleRing,
                    {
                      borderColor: rippleTint,
                      transform: [
                        {
                          scale: isUserMicRipple
                            ? Animated.add(
                                anim.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0.7, 1.15 + index * 0.34],
                                }),
                                micLevelAnim.interpolate({
                                  inputRange: [0, 1],
                                  outputRange: [0, 1.2 + index * 0.16],
                                  extrapolate: "clamp",
                                }),
                              )
                            : anim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.8, 3],
                              }),
                        },
                      ],
                      opacity: isUserMicRipple
                        ? Animated.multiply(
                            anim.interpolate({
                              inputRange: [0, 0.2, 1],
                              outputRange: [0.18, 1, 0.08],
                            }),
                            getUserMicRippleOpacity(index),
                          )
                        : anim.interpolate({
                            inputRange: [0, 0.2, 1],
                            outputRange: [0, 0.38, 0],
                          }),
                    },
                  ]}
                />
              ))}
            </View>
          )}

          <Animated.View style={agentOrbSlotStyle}>
            <View style={styles.orbWrapper}>
              <LinearGradient
                colors={[withAlpha(colors.action.primary, 0.16), colors.background.canvas]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.orbMask,
                  styles.agentOrbMask,
                  isAgentPreparingPlaybackState && styles.orbPreparingGlow,
                  isAgentSpeakingPlaybackState && styles.orbSpeakingGlow,
                ]}
              >
                <LinearGradient
                  colors={[withAlpha(colors.action.primary, 0.28), "transparent"]}
                  start={{ x: 0.2, y: 0 }}
                  end={{ x: 0.8, y: 1 }}
                  style={styles.orbInnerGlow}
                />
                <FAIcon
                  name={orbIconName}
                  size={46}
                  color={colors.text.primary}
                  solid
                  style={styles.iconClean}
                />
              </LinearGradient>
            </View>
            <Text style={styles.orbCaption}>Agent</Text>
          </Animated.View>

          <Animated.View style={userOrbSlotStyle}>
            {isListeningPlaybackState && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.micLevelHalo,
                  {
                    opacity: micLevelAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.08, 0.5],
                      extrapolate: "clamp",
                    }),
                    transform: [
                      {
                        scale: micLevelAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.92, 1.22],
                          extrapolate: "clamp",
                        }),
                      },
                    ],
                  },
                ]}
              />
            )}
            <View style={styles.orbWrapper}>
              <LinearGradient
                colors={[withAlpha(colors.accent.info, 0.2), colors.background.canvas]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.orbMask,
                  styles.userOrbMask,
                  isListeningPlaybackState && styles.userOrbReady,
                  isInterruptingPlaybackState && styles.userOrbInterrupting,
                  missedSpeechCueVisible && styles.userOrbRetry,
                ]}
              >
                <LinearGradient
                  colors={[withAlpha(colors.feedback.infoText, 0.28), "transparent"]}
                  start={{ x: 0.2, y: 0 }}
                  end={{ x: 0.8, y: 1 }}
                  style={styles.orbInnerGlow}
                />
                {/* The old FontAwesome glyph carried a `textShadow` glow. The
                    DS Icon is an SVG, which cannot take one — the glow was a
                    property of rendering an icon as TEXT, and it goes with it. */}
                <Icon name={icons.spokeUp} size={50} color={colors.text.primary} />
              </LinearGradient>
            </View>
            <Text style={styles.orbCaption}>You</Text>
          </Animated.View>
        </View>

        {/* Status Text under Orb */}
        <View style={styles.statusContainer}>
          {visibleStatus ? (
            <Text
              style={[
                styles.statusTextModern,
                Boolean(userFallbackText) && styles.retryHintText,
                // A quieter register than the status: this is an explanation,
                // not a state. Also drops the uppercase + 3pt tracking, which
                // is what keeps the sentence on one line.
                Boolean(toggleHint) && !isCalling && styles.toggleHintText,
                // A sentence to act on, so the same quieter register.
                micDenied && !isCalling && !showConnecting &&
                  styles.toggleHintText,
              ]}
            >
              {visibleStatus}
            </Text>
          ) : (
            <View style={styles.statusSpacer} />
          )}
          {micDenied && !isCalling && !showConnecting ? (
            <TouchableOpacity
              style={styles.settingsLink}
              accessibilityRole="button"
              onPress={() => {
                Linking.openSettings().catch(() => {});
              }}
            >
              <Text style={styles.settingsLinkText}>Open Settings</Text>
            </TouchableOpacity>
          ) : null}
          {isCalling && echoWarningVisible ? (
            <Text style={[styles.toggleHintText, styles.echoWarningText]}>
              {ECHO_WARNING_TEXT}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={{ flex: 1 }} />

      {/* --- HEADSET PROMPT OVERLAY --- */}
      <Modal
        visible={showHeadsetPrompt}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true} // Covers status bar on Android
        // Android back closes the prompt and stays on this screen; a second
        // back leaves, as everywhere else on it.
        onRequestClose={() => setShowHeadsetPrompt(false)}
        onDismiss={() => flushAfterModal(afterHeadsetModalRef)}
      >
        <View style={styles.promptOverlay}>
          <View style={styles.promptGlassBox}>
            <CallGatePanel
              styles={styles}
              onReady={() => {
                callGatePassedRef.current = true;
                setShowHeadsetPrompt(false);
                void updateHeadsetStatus(false);
                void startCall();
              }}
              onGoBack={() => {
                // Close first, leave once the Modal has gone. Navigating in
                // the same tick left it presented over the previous screen.
                queueAfterModal(afterHeadsetModalRef, () => {
                  if (navigation.canGoBack()) navigation.goBack();
                });
                setShowHeadsetPrompt(false);
              }}
            />
          </View>
        </View>
      </Modal>
      {/* --- SUGGESTIONS --- */}
      {/* NOW ACTUALLY FLOATING, which the comment above it has always claimed.
          It was a normal block in a `space-between` column, so the moment the
          agent sent suggestions mid-call the panel's ~250pt of height entered
          the layout and pushed the dock off the bottom of the screen — the call
          controls left the viewport at exactly the moment they became useful.

          Absolute takes it out of the height calculation entirely, so the dock
          cannot move no matter what arrives. Anchored to the MEASURED dock
          height rather than a guess, and capped so a long list overlays the orb
          instead of growing under the status bar. */}
      {showTips && suggestedResponses.length > 0 && (
        <View
          style={[
            styles.glassTipsContainer,
            { bottom: dockHeight + DOCK_BOTTOM_INSET + spacing.lg },
          ]}
        >
          <Text style={styles.tipsTitleModern}>SUGGESTIONS</Text>
          <View style={styles.tipsButtonRow}>
            {suggestedResponses.map((text, i) => (
              <TouchableOpacity
                key={i}
                style={styles.tipButtonGlass}
                onPress={() => {
                  // Handle suggestion press if needed
                }}
              >
                <Text style={styles.tipButtonTextModern}>{text}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* --- CONTROLS DOCK --- */}
      <View
        style={styles.controlsDock}
        onLayout={(e) => setDockHeight(e.nativeEvent.layout.height)}
      >
        {/* Mute. The two side slots share the width equally (flex: 1), so the
            call button stays centred now that the right side carries a label. */}
        <View style={styles.dockSideStart}>
        <TouchableOpacity
          style={[
            styles.glassControlBtn,
            isMuted && styles.glassControlBtnActive,
            !isCalling && { opacity: 0.5 }, // Visual hint but still interactive
          ]}
          onPress={() => {
            if (!isCalling) {
              setStatus("Start call to use mute");
              // Reset status after a delay?
              // Better: simple alert or nothing?
              // Actually status text is good feedback area.
              return;
            }
            toggleMute();
          }}
          // disabled={!isCalling} <-- REMOVED
        >
          <Icon name={isMuted ? "mic-off" : "mic"} size={size.icon} color={colors.text.primary} />
        </TouchableOpacity>
        </View>

        {/* End / Start Call - Main Button */}
        <Animated.View
          style={{
            transform: [
              { scale: callBtnScale },
              { translateY: callBtnTranslateY },
            ],
            zIndex: 10,
          }}
        >
          <TouchableOpacity
            style={[
              styles.mainCallButtonModern,
              isCalling || showConnecting
                ? styles.endCallButton
                : styles.startCallButton,
              isCalling && styles.activeCallButtonGlow, // Added glow when active
            ]}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={
              isCalling
                ? "End call"
                : showConnecting
                  ? "Cancel call"
                  : "Start call"
            }
            onPress={() => {
              if (isCalling) {
                userEndedRef.current = true;
                void endCall();
              } else if (showConnecting) {
                cancelConnecting();
              } else {
                void startCall();
              }
            }}
          >
            <Icon
              name={isCalling || showConnecting ? "phone-off" : "phone-call"}
              size={size.iconXl}
              color={
                isCalling || showConnecting
                  ? colors.accentOn.danger
                  : colors.accentOn.success
              }
            />
          </TouchableOpacity>
        </Animated.View>

        {/* ONE CONTROL ON THE RIGHT, and it is whichever one currently does
            something.

            This slot used to hold THREE buttons inside a plain View with no
            flexDirection, so they stacked vertically and spilled out of the
            dock — the hourglass hanging off the corner was not a layout, it was
            three children falling down a column.

            It was also showing controls that could not be used: take-your-time
            is read by the backend at JOIN, so mid-call it was rendered at half
            opacity doing nothing, and tips does nothing before a call exists.
            Showing each only when it is live means one icon at a time, and
            every icon on screen is one you can press. */}
        <View style={styles.dockSlot}>
          {!isCalling ? (
            /* Before the call — the only moment this is settable. */
            <TouchableOpacity
              style={styles.labelledControl}
              onPress={toggleTakeYourTime}
              accessibilityRole="button"
              accessibilityState={{ selected: takeYourTime }}
              accessibilityLabel="Take your time. Silence won't end the call"
            >
              <View
                style={[
                  styles.glassControlBtn,
                  takeYourTime && styles.glassControlBtnActive,
                ]}
              >
                {/* Breathes until it has been pressed once, ever. The label
                    under it says what it is; a program's call day tells the
                    person to tap "Take your time" by name, so an icon alone
                    was not enough (A9, 2026-10-12). */}
                <Animated.View style={{ opacity: takeYourTimePulse }}>
                  <Icon
                    name={icons.soon}
                    size={size.icon}
                    color={
                      takeYourTime ? colors.text.primary : colors.text.secondary
                    }
                  />
                </Animated.View>
              </View>
              <Text
                style={[
                  styles.controlLabel,
                  takeYourTime && styles.controlLabelActive,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.3}
                importantForAccessibility="no"
              >
                Take your time
              </Text>
            </TouchableOpacity>
          ) : takeYourTime ? (
            /* Mid-call in take-your-time: silence never ends a turn, so this is
               the ONLY way to hand the turn back. It outranks tips. */
            <TouchableOpacity
              style={styles.labelledControl}
              onPress={sendEndOfTurn}
              accessibilityRole="button"
              accessibilityLabel="I'm done. Hand the turn back"
            >
              <View style={styles.glassControlBtn}>
                <Icon name={icons.success} size={size.icon} color={colors.text.primary} />
              </View>
              {/* Named, like "Take your time": the call day tells the person
                  to tap "I'm done". */}
              <Text
                style={[styles.controlLabel, styles.controlLabelActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.3}
                importantForAccessibility="no"
              >
                I&apos;m done
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.glassControlBtn,
                showTips && styles.glassControlBtnActive,
              ]}
              onPress={toggleTips}
              accessibilityLabel="Suggestions"
            >
              <Icon
                name={icons.chat}
                size={size.icon}
                color={showTips ? colors.text.primary : colors.text.secondary}
              />
            </TouchableOpacity>
          )}

          {showNotificationDot && isCalling && !takeYourTime && (
            <Animated.View
              style={[
                styles.notificationBadgeModern,
                {
                  opacity: suggestionBadgeOpacity,
                  transform: [{ scale: suggestionBadgeScale }],
                },
              ]}
            >
              <Text style={styles.notificationBadgeText}>
                {suggestionBadgeCount}
              </Text>
            </Animated.View>
          )}
        </View>
      </View>

      {/* --- IDLE WARNING OVERLAY --- */}
      {/* Android Back counts as "I'm still here". Without onRequestClose,
          Back did nothing while the call counted down (L1, 10 Nov 2026). */}
      <Modal
        visible={idleWarningVisible}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={stayOnline}
      >
        <View style={styles.promptOverlay}>
          <View style={styles.promptGlassBox}>
            <Icon
              name={icons.soon}
              size={36}
              color={colors.text.accent}
              style={{ marginBottom: 16 }}
            />
            <Text style={styles.promptTitle}>Are you still there?</Text>
            <Text style={styles.promptText}>
              {idleCountdown !== null && idleCountdown > 0
                ? `Call will end in ${idleCountdown} seconds`
                : "Ending call..."}
            </Text>
            <View style={styles.promptButtonRow}>
              <TouchableOpacity
                style={styles.promptButtonPrimary}
                onPress={stayOnline}
              >
                <Text style={styles.promptButtonTextPri}>I&apos;m still here</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* --- CALL ENDED MODAL --- */}
      {/* Gated on `crisisResource === null` so it is NEVER shown at the same
          time as the crisis-support modal below. On a crisis-ended call the
          backend sends `crisis_resources` (sets crisisResource) and then
          `call_ended{reason:"crisis"}` (sets callEndReason) — without this
          guard BOTH native <Modal>s would mount at once, which wedges all
          touch input on iOS (see app/stores/nativeModal invariant) and would
          trap a distressed user unable to tap the helpline. The crisis modal
          shows first; closing it (sets crisisResource=null) then reveals this
          supportive "You matter" end screen. */}
      <Modal
        visible={callEndModalVisible}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
        onDismiss={() => flushAfterModal(afterEndModalRef)}
      >
        <View style={styles.promptOverlay}>
          <View style={styles.promptGlassBox}>
            <FAIcon
              name={
                shownEndReason === "limit_reached"
                  ? "trophy"
                  : shownEndReason === "crisis"
                    ? "heart"
                    : shownEndReason === "technical_difficulty"
                    ? "exclamation-triangle"
                    : shownEndReason === "user_ended"
                      ? "check-circle"
                    : "phone-slash"
              }
              size={36}
              color={colors.text.accent}
              style={{ marginBottom: spacing.lg }}
            />
            <Text style={styles.promptTitle}>
              {shownEndReason === "dropped"
                ? "The call dropped."
                : shownEndReason === "limit_reached"
                ? "You practiced today"
                : shownEndReason === "crisis"
                  ? "You matter"
                : shownEndReason === "technical_difficulty"
                  ? "Call unavailable"
                : shownEndReason === "user_ended"
                  ? "Call ended"
                  : "Call ended"}
            </Text>
            <Text style={styles.promptText}>
              {shownEndReason === "dropped"
                ? "The connection stopped. You can call again, or finish this practice now."
                : shownEndReason === "limit_reached"
                ? inProgram
                  // A program day goes on after its call; "come back
                  // tomorrow" sent people away with the day half done.
                  ? "That is the time for this call. Your day continues after it."
                  : "You've completed this practice session. Rest your vocal cords and come back tomorrow!"
                : shownEndReason === "crisis"
                  ? "We've paused the call and shared a support resource with you. Please reach out to someone you trust, or use the resource above."
                : shownEndReason === "technical_difficulty"
                  ? "We hit a technical problem and ended the call. This attempt will not count as completed."
                : shownEndReason === "user_ended"
                  ? "You made the call and ended it when you chose. That counts as practice."
                  : "The call was ended due to inactivity. You can start a new session anytime."}
            </Text>
            {/* The save behind this button failed. Said here, because this
                message is still on screen and the press is the retry. */}
            {callEndAckFailed ? (
              <Text style={[styles.promptText, styles.promptErrorText]}>
                We could not save this call. Try again.
              </Text>
            ) : null}
            {shownEndReason === "dropped" ? (
              <View style={styles.promptButtonRow}>
                <TouchableOpacity
                  style={[
                    styles.promptButtonPrimary,
                    isCallEndAckInProgress && styles.promptButtonDisabled,
                  ]}
                  disabled={isCallEndAckInProgress}
                  accessibilityRole="button"
                  onPress={() => void handleDroppedChoice("retry")}
                >
                  <Text style={styles.promptButtonTextPri}>Try again</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.promptButtonSecondary,
                    isCallEndAckInProgress && styles.promptButtonDisabled,
                  ]}
                  disabled={isCallEndAckInProgress}
                  accessibilityRole="button"
                  onPress={() => void handleDroppedChoice("finish")}
                >
                  <Text style={styles.promptButtonTextSec}>
                    {isCallEndAckInProgress ? "Saving..." : "Finish"}
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
            <View style={styles.promptButtonRow}>
              <TouchableOpacity
                style={[
                  styles.promptButtonPrimary,
                  isCallEndAckInProgress && styles.promptButtonDisabled,
                ]}
                disabled={isCallEndAckInProgress}
                onPress={async () => {
                  const reason = callEndReason;
                  setIsCallEndAckInProgress(true);
                  setCallEndAckFailed(false);
                  try {
                    await onCallEndAcknowledged?.({ reason });
                    if (componentMountedRef.current) {
                      setCallEndReason(null);
                      callEndReasonRef.current = null;
                    }
                  } catch (error) {
                    console.warn("Error acknowledging call end:", error);
                    if (componentMountedRef.current) setCallEndAckFailed(true);
                  } finally {
                    if (componentMountedRef.current) {
                      setIsCallEndAckInProgress(false);
                    }
                  }
                }}
              >
                <Text style={styles.promptButtonTextPri}>
                  {isCallEndAckInProgress
                    ? "Completing..."
                    : callEndAckFailed
                      ? "Try again"
                      : shownEndReason === "limit_reached"
                        ? "Done"
                        : "Got it"}
                </Text>
              </TouchableOpacity>
            </View>
            )}
          </View>
        </View>
      </Modal>

      {/* --- CRISIS SUPPORT RESOURCE --- */}
      <Modal
        visible={crisisResource !== null}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
      >
        <View style={styles.promptOverlay}>
          <View style={styles.promptGlassBox}>
            <Icon
              name={icons.care}
              size={36}
              color={colors.text.accent}
              style={{ marginBottom: spacing.lg }}
            />
            <Text style={styles.promptTitle}>
              {crisisResource?.helplineName || "Support is available"}
            </Text>
            <Text style={styles.promptText}>
              {crisisResource?.description ||
                "If you're going through something difficult, you don't have to face it alone."}
            </Text>
            <View style={styles.promptButtonRow}>
              {crisisResource?.phone ? (
                <TouchableOpacity
                  style={styles.promptButtonPrimary}
                  onPress={() => {
                    Linking.openURL(`tel:${crisisResource.phone}`).catch(
                      () => {},
                    );
                  }}
                >
                  <Text style={styles.promptButtonTextPri}>
                    Call {crisisResource.phoneDisplay || crisisResource.phone}
                  </Text>
                </TouchableOpacity>
              ) : crisisResource?.url ? (
                <TouchableOpacity
                  style={styles.promptButtonPrimary}
                  onPress={() => {
                    Linking.openURL(crisisResource.url as string).catch(
                      () => {},
                    );
                  }}
                >
                  <Text style={styles.promptButtonTextPri}>Get help</Text>
                </TouchableOpacity>
              ) : null}
              {/* The helpline is someone to talk to; the emergency number is
                  for immediate danger. Shown whenever the server knows it. */}
              {crisisResource?.emergencyNumber ? (
                <TouchableOpacity
                  style={styles.promptButtonSecondary}
                  accessibilityRole="button"
                  onPress={() => {
                    Linking.openURL(
                      `tel:${crisisResource.emergencyNumber}`,
                    ).catch(() => {});
                  }}
                >
                  <Text style={styles.promptButtonTextPri}>
                    In danger now? Call {crisisResource.emergencyNumber}
                  </Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={styles.promptButtonSecondary}
                onPress={() => setCrisisResource(null)}
              >
                <Text style={styles.promptButtonTextPri}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};
// --- ⬆️ END OF MODIFICATION ⬆️ ---

// --- NEW FUTURISTIC STYLES (color roles from the Vivid design system) ---
const useStyles = makeStyles((c) => ({
  container: {
    flex: 1,
    flexDirection: "column",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: DOCK_BOTTOM_INSET,
    paddingTop: 40, // Reduced from 60
  },

  // Visualizer area - Flexible to prevent overflow
  visualizerContainer: {
    flex: 1, // Allow to grow/shrink
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    minHeight: 280, // Ensure strictly visible
    maxHeight: 400,
  },
  dualOrbStage: {
    width: 280,
    height: 190,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  rippleLayer: {
    position: "absolute",
    top: 0,
    left: 70,
    width: 140,
    height: 140,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 0,
  },
  rippleRing: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: radius.full, // CIRCULAR
    borderWidth: 1.5,
    borderColor: withAlpha(c.accent.purple, 0.8), // Violet tint
    backgroundColor: withAlpha(c.accent.purple, 0.05),
  },
  orbSlot: {
    position: "absolute",
    top: 0,
    left: 50,
    width: 180,
    height: 180,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  orbSlotPrimary: {
    opacity: 1,
    zIndex: 3,
    transform: [{ translateX: 0 }, { translateY: -4 }, { scale: 1 }],
  },
  orbSlotBackLeft: {
    opacity: 0.45,
    zIndex: 1,
    transform: [{ translateX: -78 }, { translateY: 42 }, { scale: 0.68 }],
  },
  orbSlotBackRight: {
    opacity: 0.45,
    zIndex: 1,
    transform: [{ translateX: 78 }, { translateY: 42 }, { scale: 0.68 }],
  },
  orbSlotPreparing: {
    opacity: 0.72,
    zIndex: 2,
    transform: [{ translateX: -54 }, { translateY: 28 }, { scale: 0.78 }],
  },
  orbSlotDimmed: {
    opacity: 0.28,
  },
  orbWrapper: {
    width: 140,
    height: 140,
    borderRadius: radius.full, // CIRCULAR
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: elevationDark.e3,
      android: { elevation: 15 },
      web: { boxShadow: `0 10px 30px ${withAlpha(c.shadow, 0.5)}` },
    }),
  },
  micLevelHalo: {
    position: "absolute",
    top: -8,
    width: 156,
    height: 156,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: withAlpha(c.accent.info, 0.7),
    backgroundColor: c.accentTint.info,
  },
  orbMask: {
    width: 140,
    height: 140,
    borderRadius: radius.full, // CIRCULAR
    overflow: "hidden", // CLIP CONTENT
    borderWidth: 1,
    borderColor: withAlpha(c.accent.purple, 0.3), // Subtle stroke
    alignItems: "center",
    justifyContent: "center",
  },
  agentOrbMask: {
    borderColor: withAlpha(c.action.primary, 0.38),
  },
  userOrbMask: {
    borderColor: withAlpha(c.accent.info, 0.36),
  },
  orbPreparingGlow: {
    borderColor: withAlpha(c.action.primary, 0.56),
    backgroundColor: c.action.primaryTint,
  },
  orbSpeakingGlow: {
    borderColor: withAlpha(c.action.primary, 0.8),
    backgroundColor: c.action.primaryTint,
  },
  userOrbReady: {
    borderColor: withAlpha(c.accent.info, 0.78),
    backgroundColor: c.accentTint.info,
  },
  userOrbInterrupting: {
    borderColor: withAlpha(c.feedback.infoText, 0.9),
    backgroundColor: withAlpha(c.accent.info, 0.14),
  },
  userOrbRetry: {
    borderColor: withAlpha(c.accent.info, 0.95),
    backgroundColor: withAlpha(c.accent.info, 0.14),
  },
  orbInnerGlow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // Still used by the ONE remaining font glyph — the orb's server-driven FA5
  // icon. A textShadow is a property of rendering an icon as text; every DS
  // Icon on this screen is an SVG and cannot take one.
  iconClean: {
    textShadowColor: withAlpha(c.accent.purple, 0.4), // Subtle violet glow behind icon
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  orbCaption: {
    ...typography.eyebrow,
    marginTop: spacing.sm,
    color: c.text.secondary,
  },
  statusContainer: {
    marginTop: 18,
    minHeight: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  statusTextModern: {
    ...typography.eyebrow,
    color: c.text.primary,
    textAlign: "center",
  },
  retryHintText: {
    color: c.feedback.infoText,
    fontSize: 14,
    fontFamily: fonts.medium,
    fontWeight: "500",
    letterSpacing: 0.2,
    textTransform: "none",
  },
  echoWarningText: {
    marginTop: spacing.sm,
  },
  toggleHintText: {
    color: c.text.secondary,
    fontSize: 14,
    fontFamily: fonts.medium,
    fontWeight: "500",
    letterSpacing: 0.2,
    textTransform: "none",
  },
  statusSpacer: {
    height: 24,
  },
  settingsLink: {
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  settingsLinkText: {
    color: c.text.accent,
    fontSize: 15,
    fontFamily: fonts.semibold,
    fontWeight: "600",
  },

  // Headphone Indicator - Sleek Pill
  headphoneIndicator: {
    position: "absolute",
    top: 10, // Higher up
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: c.surface.material,
    paddingVertical: 8,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sheet, // Pill shape
    borderWidth: 1,
    borderColor: c.border.default,
  },

  // Tips / Suggestions Container
  glassTipsContainer: {
    // Floats above the dock — `bottom` is applied inline from the measured
    // dock height. left/right rather than width+alignSelf so the centring is
    // deterministic for an absolutely-positioned child.
    position: "absolute",
    left: "5%",
    right: "5%",
    maxHeight: "42%",
    backgroundColor: c.surface.material,
    borderRadius: radius.card,
    padding: 20,
    borderWidth: 1,
    borderColor: c.border.default,
    ...elevationDark.e2,
  },
  tipsTitleModern: {
    ...typography.eyebrow,
    color: c.text.tertiary,
    marginBottom: spacing.md,
  },
  tipsButtonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  tipButtonGlass: {
    backgroundColor: c.surface.control,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: radius.chip,
    borderWidth: 1,
    borderColor: c.border.strong,
  },
  tipButtonTextModern: {
    color: c.text.primary,
    fontSize: 14,
    fontFamily: fonts.medium,
    fontWeight: "500",
  },

  // Controls Dock - Floating Premium Look
  // The right-hand slot. `relative` so the unread badge can anchor to whatever
  // control is currently in it; sized to one button so the dock stays balanced
  // against the mute button opposite.
  // Both side slots take an equal share of the dock, so the call button stays
  // centred whatever width the labelled control on the right needs.
  dockSideStart: {
    flex: 1,
    alignItems: "flex-start",
  },
  dockSlot: {
    position: "relative",
    flex: 1,
    alignItems: "flex-end",
  },
  // A control with a visible name under its icon. The pill is 80 tall (8 + 64
  // + 8), and 44 + 2 + 16 fits inside it.
  labelledControl: {
    alignItems: "center",
    maxWidth: "100%",
  },
  controlLabel: {
    ...typography.caption,
    marginTop: spacing.xxs,
    color: c.text.secondary,
    textAlign: "center",
  },
  controlLabelActive: {
    color: c.text.primary,
  },
  controlsDock: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    // Wider than the old 75% / 320: the right slot now carries a label, and
    // on a 320pt phone 75% left it about 70pt, too narrow for "Take your time".
    width: "85%",
    maxWidth: 340,
    backgroundColor: c.surface.material,
    borderRadius: radius.full, // Perfect pill shape
    paddingVertical: 8,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    borderColor: c.accentTint.purple, // Very subtle violet border
    ...elevationDark.e3,
  },
  glassControlBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent", // Clean minimalist look without background
  },
  glassControlBtnActive: {
    backgroundColor: c.accentTint.purple, // Subtle violet tint when active
    borderColor: withAlpha(c.accent.purple, 0.3),
    borderWidth: 1,
  },
  mainCallButtonModern: {
    width: 64, // Sleek, perfectly sized circle
    height: 64,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    // No negative margin - fits inside the pill gracefully or slightly overlapping
    borderWidth: 0, // Removed thick stroke for a cleaner look
  },
  // Accent-coloured glows. `blur` is the CSS form of the `shadowRadius` these
  // used to carry (roughly double it) — the old props were iOS-only, so on
  // Android the tint arrived at full strength with no blur at all.
  startCallButton: {
    backgroundColor: c.accent.success,
    ...castShadow(c.accent.success, { y: 4, blur: 24, alpha: 0.4, elevation: 6 }),
  },
  endCallButton: {
    backgroundColor: c.accent.danger,
    ...castShadow(c.accent.danger, { y: 6, blur: 32, alpha: 0.6, elevation: 10 }),
  },
  activeCallButtonGlow: {
    ...castShadow(c.accent.danger, { y: 8, blur: 48, alpha: 0.8, elevation: 12 }),
  },
  disabledButton: {
    backgroundColor: c.surface.control, // Glassy disabled state
    ...noShadow,
  },
  notificationBadgeModern: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: radius.full,
    backgroundColor: c.accent.danger,
    borderWidth: 2,
    borderColor: c.background.canvas, // Match bg
    alignItems: "center",
    justifyContent: "center",
    ...castShadow(c.accent.danger, { y: 2, blur: 16, alpha: 0.7, elevation: 6 }),
  },
  notificationBadgeText: {
    color: c.accentOn.danger,
    fontSize: 10,
    fontFamily: fonts.extrabold,
    lineHeight: 13,
  },

  // Headset Prompt - Refined
  promptOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: c.overlay.scrim,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 2000,
    padding: 20,
  },
  promptGlassBox: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: c.surface.elevated,
    borderRadius: radius.sheet,
    padding: 32,
    alignItems: "center",
    borderWidth: 1,
    borderColor: c.border.default,
    ...elevationDark.e3,
  },
  promptTitle: {
    fontSize: 20,
    fontFamily: fonts.bold,
    color: c.text.primary,
    textAlign: "center",
    marginBottom: 12,
    letterSpacing: 0.5,
  },
  promptText: {
    fontSize: 15,
    color: c.text.secondary,
    textAlign: "center",
    marginBottom: 32,
    lineHeight: 24,
  },
  promptButtonRow: {
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    width: "100%",
  },
  promptButtonPrimary: {
    backgroundColor: c.action.primary,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: radius.chip,
    ...castShadow(c.action.primary, { y: 4, blur: 24, alpha: 0.4, elevation: 6 }),
  },
  promptButtonSecondary: {
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  promptButtonDisabled: {
    opacity: 0.72,
  },
  promptErrorText: {
    color: c.feedback.dangerText,
    marginTop: -spacing.sm,
  },
  promptButtonTextPri: {
    color: c.action.onPrimary,
    fontSize: 16,
    fontFamily: fonts.semibold,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  promptButtonTextSec: {
    color: c.text.secondary,
    fontSize: 16,
    fontFamily: fonts.semibold,
    fontWeight: "600",
  },
}));

/** Body of the pre-call modal. Same hook as the first-call screen. */
const CallGatePanel: React.FC<{
  styles: ReturnType<typeof useStyles>;
  onReady: () => void;
  onGoBack: () => void;
}> = ({ styles, onReady, onGoBack }) => {
  const { colors } = useTheme();
  const { step, stillLoud, busy, lowerForMe, iLowered } = useCallGate(onReady);
  const volumeStep = step === "need_lower_volume";
  return (
    <>
      <Icon
        name={icons.headphones}
        size={40}
        color={colors.text.accent}
        style={{ marginBottom: 16 }}
      />
      <Text style={styles.promptText}>
        {volumeStep ? CALL_GATE_COPY.volume : CALL_GATE_COPY.headset}
      </Text>
      <View style={styles.promptButtonRow}>
        {volumeStep ? (
          <>
            <TouchableOpacity
              style={[
                styles.promptButtonPrimary,
                busy && styles.promptButtonDisabled,
              ]}
              disabled={busy}
              onPress={lowerForMe}
            >
              <Text style={styles.promptButtonTextPri}>
                {CALL_GATE_COPY.lowerForMe}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.promptButtonSecondary}
              disabled={busy}
              onPress={iLowered}
            >
              <Text style={styles.promptButtonTextSec}>
                {CALL_GATE_COPY.iLowered}
              </Text>
            </TouchableOpacity>
            {stillLoud ? (
              <Text style={styles.promptText}>{CALL_GATE_COPY.stillLoud}</Text>
            ) : null}
          </>
        ) : null}
        <TouchableOpacity style={styles.promptButtonSecondary} onPress={onGoBack}>
          <Text style={styles.promptButtonTextSec}>Go Back</Text>
        </TouchableOpacity>
      </View>
    </>
  );
};

export default CallingWidget;
