import { useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityActionEvent,
  ImageSourcePropType,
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
import { getPremiumVideoUrl, markTechniqueStage } from "../../../../api/library";
import PressableScale from "../../../../components/PressableScale";
import {
  Button,
  ErrorState,
  fonts,
  ForceDark,
  Gradient,
  haptics,
  hitTarget,
  Icon,
  icons,
  radius,
  size,
  space,
  spacing,
  Spinner,
  spring,
  Text,
  useTheme,
  withAlpha,
} from "../../../../design-system";
import { LibStackNavigationProp, LibStackRouteProp } from "../../../../navigators/stacks/ExploreStack/LibraryStack/types";
import { PARTS, TALL } from "./cuts";
import { videoFrame } from "./frame";
import { GreyOut } from "./GreyOut";
import { LitWord } from "./LitWord";
import { Question } from "./Question";
import { Room, VideoStill } from "./Room";
import { useVoice } from "./useVoice";

/** The big title of a part, in ms. */
const TITLE_SHOWN = 2600;
const SLIDE = 320;
/** The word is full and the colour is back before the video goes on. */
const GO_ON = 420;
/** Time to see which row was right. */
const ANSWER_SHOWN = 1500;
/** No spinner for a wait nobody notices. */
const SLOW_AFTER = 900;
const DOCK = 54;

/** play: the video runs. say and ask: it stopped for you. end: all parts are done. */
type Mode = "play" | "say" | "ask" | "end";

/**
 * A Library video as short parts you swipe. It stops for you: your voice brings
 * the colour back, or you make a guess. Nothing is scored, nothing is kept, and
 * only your own tap goes on.
 */
const LibraryVideoScreen: React.FC = () => {
  const { techniqueId, tutorialId } = useRoute<LibStackRouteProp<"LibraryVideo">>().params;
  const navigation = useNavigation<LibStackNavigationProp<"LibraryVideo">>();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const isFocused = useIsFocused();
  const parts = PARTS[techniqueId];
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
  const [cover, setCover] = useState<ImageSourcePropType | null>(null);
  const cut = parts[part].segs[cutIndex];

  const drag = useSharedValue(0);
  const base = useSharedValue(0);
  const veil = useSharedValue(0);
  const grey = useSharedValue(0);
  const voice = useVoice(mode === "say" && !done && isFocused, (cut.say ?? "").replace(/ /g, "").length);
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

  const run = useCallback(
    (toPart: number, toCut: number) => {
      clearTimer();
      jumping.current = true;
      leaving.current = false;
      setMode("play");
      setPicked(null);
      setStopped(false);
      setMoving(false);
      setDone(false);
      setPart(toPart);
      setCutIndex(toCut);
      player.current?.seek(parts[toPart].segs[toCut].a, 0);
      player.current?.resume();
    },
    [parts, clearTimer],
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
        // The screen was left, or "Again" was tapped.
        if (mine !== turn.current) return;
        sliding.current = false;
        setArrived(false);
        setCover(null);
        setTitled(true);
        run(to, 0);
      };
      drag.value = withTiming(-step * height, { duration: still ? 0 : SLIDE }, () => {
        base.value = to * height;
        drag.value = 0;
        runOnJS(land)();
      });
    },
    [part, parts, drag, base, height, still, run, clearTimer, closed],
  );

  const next = useCallback(() => {
    if (cutIndex < parts[part].segs.length - 1) run(part, cutIndex + 1);
    else if (part < parts.length - 1) slide(1);
    else {
      const holds = parts.flatMap((q) => q.segs).flatMap((q) => (q.hold ? [q.hold] : []));
      setCover(holds.pop() ?? null);
      setMode("end");
      markTechniqueStage(techniqueId, "learn").catch(() => {});
    }
  }, [cutIndex, part, parts, run, slide, techniqueId]);

  /** The cut is over: your turn, or straight on. */
  const stop = () => {
    if (!cut.say && !cut.ask) {
      next();
      return;
    }
    player.current?.pause();
    setCover(cut.hold ?? null);
    setMode(cut.say ? "say" : "ask");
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
        if (mine === turn.current) next();
      },
      still ? 0 : GO_ON,
    );
  };

  const choose = (i: number) => {
    if (picked !== null || sliding.current) return;
    clearTimer();
    haptics.selection();
    setPicked(i);
    timer.current = setTimeout(next, ANSWER_SHOWN);
  };

  const again = () => {
    setTitled(true);
    setArrived(false);
    setCover(null);
    base.value = 0;
    run(0, 0);
  };

  useEffect(() => {
    veil.value = withTiming(mode === "play" ? 0 : 1, { duration: 260 });
    // Without the microphone nothing could bring the colour back, so it stays.
    const on = mode === "say" && allowed;
    grey.value = withTiming(on ? 1 : 0, { duration: on ? 420 : 200 });
  }, [mode, allowed, veil, grey]);

  useEffect(() => {
    if (!arrived) return;
    const t = setTimeout(() => setTitled(false), TITLE_SHOWN);
    return () => clearTimeout(t);
  }, [arrived, part]);

  const waiting = !failed && mode === "play" && !stopped && !moving && (!url || !arrived || buffering);
  useEffect(() => {
    if (!waiting) {
      setSlow(false);
      return;
    }
    const t = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(t);
  }, [waiting]);

  const pan = Gesture.Pan()
    .activeOffsetY([-14, 14])
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      drag.value = e.translationY;
    })
    .onEnd((e) => {
      if (e.translationY < -90 || e.velocityY < -700) runOnJS(slide)(1);
      else if (e.translationY > 90 || e.velocityY > 700) runOnJS(slide)(-1);
      else drag.value = withSpring(0, spring.gentle);
    });

  const column = useAnimatedStyle(() => ({ transform: [{ translateY: drag.value - base.value }] }));
  const shade = useAnimatedStyle(() => ({ opacity: veil.value }));
  const dots = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.abs(drag.value) / 60) }));

  const frame = videoFrame(TALL.has(techniqueId), width, height, insets.bottom);
  const room = <Room techniqueId={techniqueId} frame={frame} width={width} height={height} insets={insets} />;
  const arrive = still ? FadeIn.duration(160) : FadeInDown.springify().damping(14);
  const dock = [styles.dock, { bottom: insets.bottom + DOCK }];
  const said = [...new Set(parts.flatMap((q) => q.segs).flatMap((q) => (q.say ? [q.say] : [])))];
  const long = said.join("").length > 50;

  const neighbour = (i: number) =>
    parts[i] ? (
      <View
        key={i}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.part, { top: i * height, width, height, backgroundColor: page }]}
      >
        <VideoStill source={parts[i].still} frame={frame} />
        {room}
        <PartTitle text={parts[i].title} bottom={insets.bottom} />
      </View>
    ) : null;

  if (failed) {
    return (
      <View style={[styles.screen, styles.middle, { backgroundColor: page }]}>
        <ErrorState title="The video did not load" message="Check your connection and try again." onRetry={load} />
        <BackButton top={insets.top} onPress={navigation.goBack} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: page }]}>
      {isFocused ? <StatusBar barStyle="light-content" /> : null}
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ width, height }, column]}>
          {neighbour(part - 1)}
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
            }}
            style={[styles.part, { top: part * height, width, height, backgroundColor: page }]}
          >
            <View style={[StyleSheet.absoluteFill, styles.isolated]}>
              {url ? (
                <Video
                  ref={player}
                  source={{ uri: url, type: "m3u8" }}
                  style={[styles.layer, { left: frame.x, top: frame.y, width: frame.width, height: frame.height }]}
                  resizeMode="cover"
                  // On Android only this view can move, be clipped and be coloured like the others.
                  viewType={Platform.OS === "android" ? ViewType.TEXTURE : undefined}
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
                    if (mode !== "play" || sliding.current || t < cut.a - 0.5 || t > cut.b + 1.2) return;
                    if (jumping.current && t > cut.a + 0.06) {
                      jumping.current = false;
                      setArrived(true);
                      setCover(null);
                    }
                    if (!jumping.current && t >= cut.b - 0.05) stop();
                  }}
                />
              ) : null}
              {arrived ? null : <VideoStill source={parts[part].still} frame={frame} />}
              {cover ? (
                <Animated.View
                  key={String(cover)}
                  pointerEvents="none"
                  entering={FadeIn.duration(90)}
                  exiting={FadeOut.duration(140)}
                  style={StyleSheet.absoluteFill}
                >
                  <VideoStill source={cover} frame={frame} />
                </Animated.View>
              ) : null}
              {room}
              <GreyOut on={grey} lit={lit} width={width} height={height} />
            </View>

            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, shade]}>
              <Gradient
                colors={[withAlpha(page, 0.06), withAlpha(page, 0.12), withAlpha(page, 0.9), page]}
                locations={[0, 0.48, 0.76, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>

            {titled && mode === "play" ? (
              <Animated.View pointerEvents="none" exiting={FadeOut.duration(260)} style={StyleSheet.absoluteFill}>
                <PartTitle text={parts[part].title} bottom={insets.bottom} />
              </Animated.View>
            ) : null}

            {stopped ? (
              <Animated.View
                pointerEvents="none"
                entering={FadeIn.duration(140)}
                exiting={FadeOut.duration(100)}
                style={[StyleSheet.absoluteFill, styles.middle]}
              >
                <Icon name={icons.play} size={64} color={white} />
              </Animated.View>
            ) : null}

            {mode === "say" ? (
              <Animated.View
                key={`${part}-${cutIndex}`}
                entering={arrive}
                exiting={FadeOut.duration(160)}
                style={[dock, styles.say]}
              >
                <LitWord text={cut.say!} level={voice.level} lit={lit} still={still} />
                <PressableScale
                  onPress={goOn}
                  accessibilityRole="button"
                  accessibilityLabel="Go on"
                  style={[styles.goOn, { backgroundColor: colors.action.primary }]}
                >
                  <Icon name={icons.forward} size={28} color={colors.action.onPrimary} />
                </PressableScale>
              </Animated.View>
            ) : null}

            {mode === "ask" && cut.ask ? (
              <Animated.View entering={arrive} exiting={FadeOut.duration(160)} style={dock}>
                <Question ask={cut.ask} picked={picked} onPick={choose} />
              </Animated.View>
            ) : null}

            {mode === "end" ? (
              <Animated.View entering={FadeIn.duration(260)} style={[dock, styles.end]}>
                <View style={styles.said}>
                  {said.map((words, i) => (
                    <Animated.View
                      key={words}
                      entering={still ? undefined : FadeInDown.delay(120 + i * 70).springify().damping(13)}
                    >
                      <Text variant="h1" color={colors.action.primary} style={long ? styles.saidLong : styles.saidShort}>
                        {words}
                      </Text>
                    </Animated.View>
                  ))}
                </View>
                <Button label="Again" onPress={again} />
              </Animated.View>
            ) : null}
          </Pressable>
          {neighbour(part + 1)}
        </Animated.View>
      </GestureDetector>

      {slow ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.middle]}>
          <Spinner />
        </View>
      ) : null}

      <Animated.View
        pointerEvents="none"
        accessible
        accessibilityLabel={`Part ${part + 1} of ${parts.length}`}
        style={[styles.dots, { bottom: insets.bottom + 18 }, dots]}
      >
        {parts.map((q, i) => (
          <View
            key={q.title}
            style={[
              styles.dot,
              i === part && styles.dotNow,
              { backgroundColor: i <= part ? colors.action.primary : withAlpha(white, 0.4) },
            ]}
          />
        ))}
      </Animated.View>
      <BackButton top={insets.top} onPress={navigation.goBack} />
    </View>
  );
};

const PART_ACTIONS = [
  { name: "nextPart", label: "Next part" },
  { name: "previousPart", label: "Previous part" },
];

const PartTitle: React.FC<{ text: string; bottom: number }> = ({ text, bottom }) => (
  <View pointerEvents="none" style={[styles.title, { bottom: bottom + DOCK + spacing.md }]}>
    <Text variant="screenTitle" color="primary" style={styles.titleText}>
      {text}
    </Text>
  </View>
);

const BackButton: React.FC<{ top: number; onPress: () => void }> = ({ top, onPress }) => {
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
  middle: { alignItems: "center", justifyContent: "center" },
  layer: { position: "absolute" },
  isolated: { isolation: "isolate" },
  part: { position: "absolute", left: 0, overflow: "hidden" },
  dock: { position: "absolute", left: spacing.xl, right: spacing.xl },
  say: { alignItems: "center" },
  goOn: {
    width: 64,
    height: 64,
    marginTop: spacing.lg,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  end: { gap: spacing["2xl"] },
  said: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md },
  saidShort: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 40, letterSpacing: -1 },
  saidLong: { fontFamily: fonts.extrabold, fontSize: 22, lineHeight: 32, letterSpacing: -0.5 },
  title: { position: "absolute", left: spacing.xl, right: spacing["5xl"] },
  titleText: { fontFamily: fonts.extrabold, letterSpacing: -1.2 },
  dots: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: spacing.sm },
  dot: { width: 7, height: 7, borderRadius: radius.full },
  dotNow: { width: 24 },
  back: {
    position: "absolute",
    left: space.screenX,
    width: hitTarget.min,
    height: hitTarget.min,
    justifyContent: "center",
  },
});
