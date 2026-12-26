import {
  useIsFocused,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityActionEvent,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Video, { VideoRef, ViewType } from "react-native-video";
import {
  getPremiumVideoUrl,
  markTechniqueStage,
} from "../../../../api/library";
import {
  ErrorState,
  easing,
  fonts,
  ForceDark,
  haptics,
  hitTarget,
  Icon,
  icons,
  size,
  space,
  spacing,
  Spinner,
  spring,
  Text,
  useTheme,
  withAlpha,
} from "../../../../design-system";
import {
  LibStackNavigationProp,
  LibStackRouteProp,
} from "../../../../navigators/stacks/ExploreStack/LibraryStack/types";
import { GreyOut } from "./GreyOut";
import { lastWords } from "./lastWords";
import { wordSize } from "./LitWord";
import { useLibraryWatchedStore } from "../../../../stores/libraryWatched";
import { calmRate } from "./calmRate";
import { CALM, PARTS, Step, TALL } from "./cuts";
import { videoFrame } from "./frame";
import { PartMarks } from "./PartMarks";
import { Question } from "./Question";
import { ROOMS } from "./rooms";
import { Room, TopShade, VideoStill } from "./Room";
import { Turn } from "./Turn";
import { useVoice } from "./useVoice";

/** The big title of a part, in ms. */
const TITLE_SHOWN = 2600;
const SLIDE = 320;
/** The words are full before the video goes on. */
const GO_ON = 420;
/** Time to see which row was right. */
const ANSWER_SHOWN = 1500;
/** No spinner for a wait nobody notices. */
const SLOW_AFTER = 900;
/** A silent step: the colour comes back by itself in this time, as long as one slow breath. */
const BREATH = 6000;
const DOCK = 54;
const LIFT = 460;
/** Where the soft dark begins, and where your words begin, in parts of the screen. */
const DUSK = 0.38;
const WORDS = 0.6;
/** The play sign: the same when you pause and at the end, where it sits under the face. */
const PLAY = 64;
const REPLAY = 0.4;
/** Behind the sign, so it stays clear on a white shirt. */
const DIM = 0.3;

/** play: the video runs. say and ask: it stopped for you. end: all parts are done. */
type Mode = "play" | "say" | "ask" | "end";

/**
 * A Library video as short parts you swipe. It stops for you: the picture
 * moves up and your voice brings back its colour and makes the words strong, or you make a guess. Nothing is scored, nothing is kept, and
 * only your own tap goes on.
 */
const LibraryVideoScreen: React.FC = () => {
  const { techniqueId, tutorialId } =
    useRoute<LibStackRouteProp<"LibraryVideo">>().params;
  const navigation = useNavigation<LibStackNavigationProp<"LibraryVideo">>();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const isFocused = useIsFocused();
  const parts = PARTS[techniqueId];
  const markWatched = useLibraryWatchedStore((w) => w.markWatched);
  const page = colors.background.canvas;
  const white = colors.text.primary;

  const player = useRef<VideoRef>(null);
  /** The player has not arrived at the new cut yet. */
  const jumping = useRef(true);
  const sliding = useRef(false);
  const leaving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Changes with every move, so a late answer or tap cannot move you twice. */
  const turn = useRef(0);

  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [part, setPart] = useState(0);
  /** Where the player is in the column. Only a swipe moves it: when one part runs into the next, nothing jumps. */
  const [slot, setSlot] = useState(0);
  const [cutIndex, setCutIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("play");
  const [picked, setPicked] = useState<number | null>(null);
  const [arrived, setArrived] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [titled, setTitled] = useState(true);
  const [moving, setMoving] = useState(false);
  const [done, setDone] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [slow, setSlow] = useState(false);
  const cut = parts[part].segs[cutIndex];
  /** Some stops have more than one step on the same picture. */
  const [stepIndex, setStepIndex] = useState(0);
  const step: Step = stepIndex === 0 ? cut : cut.then![stepIndex - 1];
  const words = step.say ?? step.do ?? "";
  const [rate, setRate] = useState(1);

  const drag = useSharedValue(0);
  const base = useSharedValue(0);
  const played = useSharedValue(0);
  const near = useSharedValue(0);
  const [soon, setSoon] = useState(false);
  const veil = useSharedValue(0);
  const grey = useSharedValue(0);
  const voice = useVoice(
    mode === "say" && !!step.say && !done && isFocused,
    words.replace(/ /g, "").length,
  );
  const { closed, allowed, lit } = voice;

  const load = useCallback(() => {
    setFailed(false);
    setUrl(null);
    getPremiumVideoUrl(tutorialId)
      .then((r) => setUrl(r.videoUrl))
      .catch(() => setFailed(true));
  }, [tutorialId]);
  useEffect(load, [load]);

  const clearTimer = useCallback(() => {
    turn.current += 1;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => clearTimer, [clearTimer]);

  /** `flow`: the video is already there and simply keeps running. */
  const run = useCallback(
    (toPart: number, toCut: number, flow = false) => {
      clearTimer();
      jumping.current = !flow;
      leaving.current = false;
      setMode("play");
      setPicked(null);
      setStopped(false);
      setMoving(false);
      setDone(false);
      setPart(toPart);
      setSoon(false);
      if (toCut === 0) {
        played.value = 0;
        near.value = 0;
      }
      setCutIndex(toCut);
      setStepIndex(0);
      setRate(1);
      if (!flow) player.current?.seek(parts[toPart].segs[toCut].a, 0);
      player.current?.resume();
    },
    [parts, clearTimer, played, near],
  );

  /** Slide to another part. Its own picture covers the player until the video has arrived there. */
  const slide = useCallback(
    (step: 1 | -1) => {
      const to = part + step;
      if (sliding.current) return;
      if (to < 0 || to >= parts.length) {
        drag.value = withSpring(0, spring.gentle);
        return;
      }
      sliding.current = true;
      clearTimer();
      const mine = turn.current;
      setMoving(true);
      setDone(true);
      player.current?.pause();
      const land = async () => {
        await closed();
        // The screen was left, or the video plays again.
        if (mine !== turn.current) return;
        sliding.current = false;
        setArrived(false);
        setTitled(true);
        setSlot(slot + step);
        run(to, 0);
      };
      drag.value = withTiming(
        -step * height,
        { duration: still ? 0 : SLIDE },
        () => {
          base.value = (slot + step) * height;
          drag.value = 0;
          runOnJS(land)();
        },
      );
    },
    [part, slot, parts, drag, base, height, still, run, clearTimer, closed],
  );

  /** The video goes on by itself. A new part only shows its title. */
  const next = useCallback(
    (flow: boolean) => {
      if (cutIndex < parts[part].segs.length - 1) run(part, cutIndex + 1, flow);
      else if (part < parts.length - 1) {
        setTitled(true);
        // A passage that is left out: jump over it.
        const gap = parts[part + 1].segs[0].a > parts[part].segs[cutIndex].b;
        run(part + 1, 0, flow && !gap);
      } else {
        setMode("end");
        markWatched(techniqueId);
        markTechniqueStage(techniqueId, "learn").catch(() => {});
      }
    },
    [cutIndex, part, parts, run, techniqueId, markWatched],
  );

  /** The cut is over: your turn, or straight on. */
  const stop = () => {
    if (!cut.say && !cut.do && !cut.ask) {
      next(true);
      return;
    }
    player.current?.pause();
    setMode(cut.ask ? "ask" : "say");
  };

  const goOn = () => {
    if (leaving.current || sliding.current) return;
    leaving.current = true;
    clearTimer();
    const mine = turn.current;
    haptics.light();
    setDone(true);
    lit.value = withTiming(1, { duration: still ? 0 : SLIDE });
    timer.current = setTimeout(
      async () => {
        await closed();
        if (mine !== turn.current) return;
        if (stepIndex < (cut.then?.length ?? 0)) {
          leaving.current = false;
          setDone(false);
          setStepIndex(stepIndex + 1);
        } else next(false);
      },
      still ? 0 : GO_ON,
    );
  };

  const choose = (i: number) => {
    if (picked !== null || sliding.current) return;
    clearTimer();
    haptics.selection();
    setPicked(i);
    timer.current = setTimeout(() => next(false), ANSWER_SHOWN);
  };

  const again = () => {
    setTitled(true);
    setArrived(false);
    run(0, 0);
  };

  const best = lastWords(parts);
  const bestSize = wordSize(best, width - spacing.xl * 2, height);
  // Without words to show below it, the picture stays full screen at the end.
  const lifted = mode === "say" || mode === "ask" || (mode === "end" && !!best);
  useEffect(() => {
    veil.value = withTiming(lifted ? 1 : 0, {
      duration: still ? 0 : LIFT,
      easing: easing.inOut,
    });
  }, [lifted, still, veil]);

  // The colour leaves on your turn and your voice brings it back. Without the microphone nothing could, so it stays.
  // It also leaves at the end, until you play again.
  useEffect(() => {
    if (mode === "say" && step.do) {
      lit.value = 0;
      lit.value = withTiming(1, { duration: BREATH, easing: easing.inOut });
    } else if (mode === "say" && !allowed) lit.value = 1;
    if (mode === "end") lit.value = 0;
    const on = (mode === "say" && (allowed || !!step.do)) || mode === "end";
    grey.value = withTiming(on ? 1 : 0, { duration: on ? LIFT : 200 });
  }, [mode, allowed, lit, grey, step.do, stepIndex]);

  useEffect(() => {
    if (!arrived) return;
    const t = setTimeout(() => setTitled(false), TITLE_SHOWN);
    return () => clearTimeout(t);
  }, [arrived, part]);

  const waiting =
    !failed &&
    mode === "play" &&
    !stopped &&
    !moving &&
    (!url || !arrived || buffering);
  useEffect(() => {
    if (!waiting) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(t);
  }, [waiting]);

  const speaking = mode === "say";
  const pan = Gesture.Pan()
    .activeOffsetY([-14, 14])
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      // On your turn a swipe up goes on in the same video, so the page only gives a little.
      drag.value =
        speaking && e.translationY < 0 ? e.translationY * 0.15 : e.translationY;
    })
    .onEnd((e) => {
      const up = e.translationY < -90 || e.velocityY < -700;
      if (up && speaking) {
        drag.value = withSpring(0, spring.gentle);
        runOnJS(goOn)();
      } else if (up) runOnJS(slide)(1);
      else if (e.translationY > 90 || e.velocityY > 700) runOnJS(slide)(-1);
      else drag.value = withSpring(0, spring.gentle);
    });

  const column = useAnimatedStyle(() => ({
    transform: [{ translateY: drag.value - base.value }],
  }));
  const shade = useAnimatedStyle(() => ({ opacity: veil.value }));
  const dots = useAnimatedStyle(() => ({
    opacity: (1 - Math.min(1, Math.abs(drag.value) / 60)) * (1 - veil.value),
  }));

  const tall = TALL.has(techniqueId);
  const frame = videoFrame(tall, width, height);
  /** On your turn the person moves up, so that nothing covers them. A tall video already has them high enough. */
  const up = Math.max(0, frame.y - insets.top * 0.2);
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: -up * veil.value }],
  }));
  const rising = useAnimatedStyle(() => ({
    opacity: 0.3 + 0.7 * near.value,
    transform: [
      {
        translateY:
          (1 - near.value) *
          (1 - near.value) *
          (insets.bottom + DOCK + spacing["3xl"]),
      },
    ],
  }));
  const room = (
    <Room
      techniqueId={techniqueId}
      frame={frame}
      height={height}
      insets={insets}
    />
  );
  const arrive = still
    ? FadeIn.duration(160)
    : FadeInDown.springify().damping(14);
  const dock = [styles.dock, { bottom: insets.bottom + DOCK }];

  const after = cut.then?.[stepIndex] ?? parts[part].segs[cutIndex + 1];
  const nextLine =
    after?.say ??
    after?.do ??
    (after ? parts[part].title : (parts[part + 1]?.title ?? "Your words"));

  const neighbour = (step: 1 | -1) => {
    const i = part + step;
    return parts[i] ? (
      <View
        key={slot + step}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.part,
          { top: (slot + step) * height, width, height, backgroundColor: page },
        ]}
      >
        <VideoStill source={parts[i].still} frame={frame} />
        {room}
        <TopShade height={insets.top + 110} />
        <PartTitle text={parts[i].title} bottom={insets.bottom} low={tall} />
      </View>
    ) : null;
  };

  if (failed) {
    return (
      <View style={[styles.screen, styles.middle, { backgroundColor: page }]}>
        <ErrorState
          title="The video did not load"
          message="Check your connection and try again."
          onRetry={load}
        />
        <BackButton top={insets.top} onPress={navigation.goBack} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: page }]}>
      {isFocused ? <StatusBar barStyle="light-content" /> : null}
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ width, height }, column]}>
          {neighbour(-1)}
          <Pressable
            // While it is your turn, a screen reader must reach the word and the buttons inside.
            accessible={mode === "play"}
            accessibilityRole="button"
            accessibilityLabel={`${parts[part].title}. ${stopped ? "Play" : "Pause"}`}
            accessibilityActions={PART_ACTIONS}
            onAccessibilityAction={(e: AccessibilityActionEvent) =>
              slide(e.nativeEvent.actionName === "nextPart" ? 1 : -1)
            }
            onPress={() => {
              if (mode === "play") setStopped((v) => !v);
              if (mode === "end") again();
            }}
            style={[
              styles.part,
              { top: slot * height, width, height, backgroundColor: page },
            ]}
          >
            <Animated.View style={[{ width, height }, styles.isolated, lift]}>
              {url ? (
                <Video
                  ref={player}
                  source={{ uri: url, type: "m3u8" }}
                  style={[
                    styles.layer,
                    {
                      left: frame.x,
                      top: frame.y,
                      width: frame.width,
                      height: frame.height,
                    },
                  ]}
                  resizeMode="stretch"
                  // On Android only this view can move, be clipped and be coloured like the others.
                  viewType={
                    Platform.OS === "android" ? ViewType.TEXTURE : undefined
                  }
                  rate={rate}
                  paused={mode !== "play" || stopped || moving || !isFocused}
                  ignoreSilentSwitch="ignore"
                  progressUpdateInterval={50}
                  onBuffer={(e) => setBuffering(e.isBuffering)}
                  onError={() => setFailed(true)}
                  onLoad={() => player.current?.seek(cut.a, 0)}
                  onEnd={() => {
                    if (mode === "play" && !sliding.current) stop();
                  }}
                  onProgress={({ currentTime: t }) => {
                    if (
                      mode !== "play" ||
                      sliding.current ||
                      t < cut.a - 0.5 ||
                      t > cut.b + 1.2
                    )
                      return;
                    if (jumping.current && t > cut.a + 0.06) {
                      jumping.current = false;
                      setArrived(true);
                    }
                    if (jumping.current) return;
                    const from = parts[part].segs[0].a;
                    const to = parts[part].segs[parts[part].segs.length - 1].b;
                    played.value = withTiming(
                      Math.min(1, (t - from) / (to - from)),
                      { duration: 80 },
                    );
                    const last = parts[part].segs[parts[part].segs.length - 1];
                    setSoon(to - t < 5 && !last.say && !last.do && !last.ask);
                    near.value = withTiming(
                      Math.max(0, Math.min(1, (t - to + 5) / 5)),
                      { duration: 90 },
                    );
                    setRate(calmRate(CALM[techniqueId], t));
                    if (t >= cut.b - 0.05) stop();
                  }}
                />
              ) : null}
              {arrived ? null : (
                <VideoStill source={parts[part].still} frame={frame} />
              )}
              {room}
              <GreyOut on={grey} lit={lit} width={width} height={height} />
            </Animated.View>
            <TopShade height={insets.top + 110} />

            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, shade]}
            >
              <Image
                source={ROOMS[techniqueId].dusk}
                resizeMode="stretch"
                style={[
                  styles.layer,
                  {
                    left: 0,
                    top: height * DUSK,
                    width,
                    height: height * (1 - DUSK),
                  },
                ]}
                fadeDuration={0}
              />
            </Animated.View>

            {titled && mode === "play" ? (
              <Animated.View
                pointerEvents="none"
                exiting={FadeOut.duration(260)}
                style={StyleSheet.absoluteFill}
              >
                <PartTitle
                  text={parts[part].title}
                  bottom={insets.bottom}
                  low={tall}
                />
              </Animated.View>
            ) : null}

            {soon && mode === "play" && parts[part + 1] ? (
              <Animated.View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, still ? undefined : rising]}
              >
                <PartTitle
                  text={parts[part + 1].title}
                  bottom={insets.bottom}
                  low={tall}
                />
              </Animated.View>
            ) : null}

            {stopped ? (
              <Animated.View
                pointerEvents="none"
                entering={FadeIn.duration(140)}
                exiting={FadeOut.duration(100)}
                style={[StyleSheet.absoluteFill, styles.middle]}
              >
                <Icon name={icons.play} size={PLAY} color={white} />
              </Animated.View>
            ) : null}

            {mode === "say" ? (
              <Animated.View
                key={`${part}-${cutIndex}-${stepIndex}`}
                entering={FadeIn.delay(still ? 0 : LIFT / 2).duration(260)}
                exiting={FadeOut.duration(160)}
                style={[
                  styles.turn,
                  { top: height * WORDS, bottom: insets.bottom + spacing.xs },
                ]}
              >
                <Turn
                  text={words}
                  cue={step.cue}
                  silent={!step.say}
                  next={nextLine}
                  level={voice.level}
                  lit={lit}
                  still={still}
                  width={width}
                  height={height}
                  onGoOn={goOn}
                />
              </Animated.View>
            ) : null}

            {mode === "ask" && cut.ask ? (
              <Animated.View
                entering={arrive}
                exiting={FadeOut.duration(160)}
                style={dock}
              >
                <Question ask={cut.ask} picked={picked} onPick={choose} />
              </Animated.View>
            ) : null}

            {mode === "end" ? (
              <Animated.View
                pointerEvents="none"
                entering={FadeIn.duration(LIFT)}
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: withAlpha(page, DIM) },
                ]}
              />
            ) : null}
            {mode === "end" ? (
              <Animated.View
                entering={FadeIn.delay(still ? 0 : LIFT).duration(260)}
                style={[
                  styles.replay,
                  { top: height * (best ? REPLAY : 0.5) - PLAY / 2 },
                ]}
              >
                <Pressable
                  onPress={again}
                  hitSlop={spacing.xl}
                  accessibilityRole="button"
                  accessibilityLabel="Play again"
                >
                  <Icon name={icons.play} size={PLAY} color={white} />
                </Pressable>
              </Animated.View>
            ) : null}

            {mode === "end" ? (
              <Animated.View
                entering={FadeIn.duration(260)}
                style={[dock, styles.end]}
              >
                {best ? (
                  <View>
                    <Text variant="title" color="accent" style={styles.your}>
                      Your words
                    </Text>
                    <Text
                      variant="screenTitle"
                      color="primary"
                      allowFontScaling={false}
                      style={[
                        styles.best,
                        {
                          fontSize: bestSize,
                          lineHeight: bestSize * 1.16,
                          letterSpacing: -bestSize * 0.035,
                        },
                      ]}
                    >
                      {best}
                    </Text>
                  </View>
                ) : null}
              </Animated.View>
            ) : null}
          </Pressable>
          {neighbour(1)}
        </Animated.View>
      </GestureDetector>

      {slow ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.middle]}
        >
          <Spinner />
        </View>
      ) : null}

      <Animated.View pointerEvents="none" style={[styles.marks, dots]}>
        <PartMarks count={parts.length} now={part} played={played} />
      </Animated.View>
      <BackButton top={insets.top} onPress={navigation.goBack} />
    </View>
  );
};

const PART_ACTIONS = [
  { name: "nextPart", label: "Next part" },
  { name: "previousPart", label: "Previous part" },
];

/** `low`: one smaller line at the very bottom, under captions that are in the picture itself. */
const PartTitle: React.FC<{ text: string; bottom: number; low: boolean }> = ({
  text,
  bottom,
  low,
}) => (
  <View
    pointerEvents="none"
    style={[
      styles.title,
      low
        ? { bottom: Math.max(bottom - spacing.xs, spacing.sm) }
        : { bottom: bottom + DOCK + spacing.md },
    ]}
  >
    <Text
      variant={low ? "h2" : "screenTitle"}
      color="primary"
      numberOfLines={low ? 1 : undefined}
      style={low ? undefined : styles.titleText}
    >
      {text}
    </Text>
  </View>
);

const BackButton: React.FC<{ top: number; onPress: () => void }> = ({
  top,
  onPress,
}) => {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={[styles.back, { top: top + spacing.sm }]}
    >
      <Icon name={icons.back} size={size.iconLg} color={colors.text.primary} />
    </Pressable>
  );
};

/** Always dark, in both looks: what is around a video should not be brighter than it. */
const LibraryVideo = () => {
  const { techniqueId } = useRoute<LibStackRouteProp<"LibraryVideo">>().params;
  return (
    <ForceDark>
      <LibraryVideoScreen key={techniqueId} />
    </ForceDark>
  );
};

export default LibraryVideo;

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden" },
  replay: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  middle: { alignItems: "center", justifyContent: "center" },
  layer: { position: "absolute" },
  turn: { position: "absolute", left: spacing.xl, right: spacing.xl },
  isolated: { isolation: "isolate" },
  part: { position: "absolute", left: 0, overflow: "hidden" },
  dock: { position: "absolute", left: spacing.xl, right: spacing.xl },
  end: { gap: spacing["2xl"] },
  your: { marginBottom: spacing.xs },
  best: { fontFamily: fonts.extrabold },
  title: { position: "absolute", left: spacing.xl, right: spacing["5xl"] },
  titleText: { fontFamily: fonts.extrabold, letterSpacing: -1.2 },
  marks: {
    position: "absolute",
    right: spacing.md,
    top: 0,
    bottom: 0,
    justifyContent: "center",
  },
  back: {
    position: "absolute",
    left: space.screenX,
    width: hitTarget.min,
    height: hitTarget.min,
    justifyContent: "center",
  },
});
