import { Audio, InterruptionModeAndroid, InterruptionModeIOS } from "expo-av";
import * as FileSystem from "expo-file-system";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useSharedValue, withTiming } from "react-native-reanimated";
import { ensurePlaybackSession } from "../../../../util/audio/playbackSession";
import { createVoiceMeter } from "./voiceMeter";

/** How long the video may wait for the microphone to close, at most. */
const CLOSE_WAIT = 1000;

/**
 * Hears THAT you speak, never what: loudness only. The sound file is deleted at once.
 *
 * It only makes the words strong. It never ends your turn: a silent block and
 * being finished sound the same, so only a tap goes on.
 */
export function useVoice(on: boolean, letters: number) {
  const level = useSharedValue(0);
  const lit = useSharedValue(0);
  const [allowed, setAllowed] = useState(true);
  const [awake, setAwake] = useState(AppState.currentState !== "background");
  const closing = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setAwake(s !== "background"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!on || !awake) return;
    const meter = createVoiceMeter(letters);
    let off = false;
    let recording: Audio.Recording | null = null;
    lit.value = 0;
    level.value = 0;

    const hear = (db: number) => {
      if (off) return;
      const heard = meter(db);
      level.value = withTiming(heard.level, { duration: 90 });
      lit.value = withTiming(heard.lit, { duration: 120 });
    };

    const opening = (async () => {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        setAllowed(false);
        return;
      }
      setAllowed(true);
      if (off) return;
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        interruptionModeIOS: InterruptionModeIOS.DoNotMix,
        interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
      if (off) return;
      const made = await Audio.Recording.createAsync(
        { ...Audio.RecordingOptionsPresets.LOW_QUALITY, isMeteringEnabled: true },
        (s) => {
          if (s.isRecording && s.metering != null) hear(s.metering);
        },
        50,
      );
      recording = made.recording;
    })().catch(() => setAllowed(false));

    return () => {
      off = true;
      closing.current = opening.then(async () => {
        if (recording) {
          await recording.stopAndUnloadAsync().catch(() => {});
          const file = recording.getURI();
          if (file) FileSystem.deleteAsync(file, { idempotent: true }).catch(() => {});
        }
        await ensurePlaybackSession();
      });
    };
  }, [on, awake, letters, level, lit]);

  /** Resolves when the microphone is closed, so the video does not start in the phone's quiet call speaker. */
  const closed = useCallback(
    () => Promise.race([closing.current, new Promise<void>((done) => setTimeout(done, CLOSE_WAIT))]),
    [],
  );

  return { level, lit, allowed, closed };
}
