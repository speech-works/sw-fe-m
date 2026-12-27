import {
  useIsFocused,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Video, { VideoRef, ViewType } from "react-native-video";
import { markTechniqueStage } from "../../../../api/library";
import {
  ErrorState,
  easing,
  fonts,
  ForceDark,
  haptics,
  hitTarget,
  Icon,
  IconButton,
  icons,
  size,
  space,
  spacing,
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
import { wordSize } from "./LitWord";
import { useFriendsStore } from "../../../../stores/friends";
import { useLibraryWatchedStore } from "../../../../stores/libraryWatched";
import { ANALYTICS_EVENTS } from "../../../../util/analytics/analyticsEvents";
import { track } from "../../../../util/analytics/postHog";
import { videoAddress } from "./address";
import { PARTS, Step, TALL } from "./cuts";
import { videoFrame } from "./frame";
import { NextLine } from "./NextLine";
import { Outro } from "./Outro";
import { PartMarks } from "./PartMarks";
import { Question } from "./Question";
import { ROOMS } from "./rooms";
import { Room, TopShade, VideoStill } from "./Room";
import { justPractice, lastWords, Picks, stepsOf, yours } from "./steps";
import { Turn } from "./Turn";
import { useTap } from "./useTap";
import { useVoice } from "./useVoice";

/** The big title of a part, in ms. */
const TITLE_SHOWN = 2600;
const SLIDE = 320;
/** The words are full before the video goes on. */
const GO_ON = 420;
/** Time to see the row you tapped, and to read what is said back to it. */
const ANSWER_SHOWN = 500;
const REPLY_SHOWN = 2200;
/** The internet is slow: how long the picture may stand still before it dims, on its way to a new place and in the middle. */
const SEEK_WAIT = 900;
const PLAY_WAIT = 400;
/** After this long you get a button to try again. */
const STUCK_AFTER = 12000;
const LOOK = 200;
/** Android keeps what was just played, and starts again only with enough to go on. */
const BUFFER = {
  backBufferDurationMs: 10000,
  bufferForPlaybackAfterRebufferMs: 5000,
};
/** A silent step: the colour comes back by itself in this time, as long as one slow breath. */
const BREATH = 6000;
const DOCK = 54;
const LIFT = 460;
/** Where the soft dark begins, and where your words begin, in parts of the screen. */
const DUSK = 0.38;
const WORDS = 0.6;
/** How much of the room goes on under the page. A swipe on your turn never lifts it further. */
const UNDER = 160;
/** The play sign: the same when you pause and at the end, where it sits under the face. */
const PLAY = 64;
const REPLAY = 0.4;
const RETRY = 56;
/** Behind the sign, so it stays clear on a white shirt. */
const DIM = 0.3;

/** play: the video runs. say and ask: it stopped for you. outro: the Speechworks card. end: all is done. */
type Mode = "play" | "say" | "ask" | "outro" | "end";

/**
 * A Library video as short parts you swipe. It stops for you: the picture
 * moves up and your voice brings back its colour and makes the words strong, or
 * you choose something the video uses later. Nothing is scored, nothing is
 * saved, and only your own tap goes on.
 */
const LibraryVideoScreen: React.FC = () => {
  const {
    techniqueId,
    tutorialId,
    practice = false,
  } = useRoute<LibStackRouteProp<"LibraryVideo">>().params;
  const navigation = useNavigation<LibStackNavigationProp<"LibraryVideo">>();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const isFocused = useIsFocused();
  const whole = PARTS[techniqueId];
  /** The short version, with only your turns. */
  const [short, setShort] = useState(practice);
  const parts = useMemo(
    () => (short ? justPractice(whole) : whole),
    [short, whole],
  );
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
  /** Where the player should be when it arrives. */
  const aim = useRef(parts[0].segs[0].a);
  const lastSeen = useRef({ t: -1, at: Date.now() });
  const started = useRef(false);
  const retried = useRef(false);
  /** Your turn just ended, so the next title waits until your words are gone. */
  const afterTurn = useRef(false);

  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [part, setPart] = useState(0);
  /** Where the player is in the column. Only a swipe moves it: when one part runs into the next, nothing jumps. */
  const [slot, setSlot] = useState(0);
  const [cutIndex, setCutIndex] = useState(0);
  const [mode, setMode] = useState<Mode>("play");
  const [picked, setPicked] = useState<number | null>(null);
  /** The row you put first, once all rows have a place. */
  const [first, setFirst] = useState<number | null>(null);
  const [arrived, setArrived] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [titled, setTitled] = useState(true);
  const [moving, setMoving] = useState(false);
  const [done, setDone] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [picks, setPicks] = useState<Picks>({});
  const cut = parts[part].segs[cutIndex];
  /** Some stops have more than one step on the same picture. */
  const [stepIndex, setStepIndex] = useState(0);
  const [tinted, setTinted] = useState(false);
  const steps = stepsOf(cut, picks);
  const step: Step = steps[stepIndex] ?? cut;
  const words = step.say ?? step.do ?? "";

  const drag = useSharedValue(0);
  /** The sign to swipe up lifts the page a little. Your finger comes first. */
  const nudge = useSharedValue(0);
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

  const load = useCallback(
    (fresh: boolean) => {
      setFailed(false);
      setStuck(false);
      setArrived(false);
      setUrl(null);
      jumping.current = true;
      videoAddress(tutorialId, fresh)
        .then(setUrl)
        // Once it has played, the picture stays and a small button tries again.
        .catch(() => (started.current ? setStuck(true) : setFailed(true)));
    },
    [tutorialId],
  );
  useEffect(() => load(false), [load]);
  /** It must stay the same while it plays, or the video loads again. */
  const source = useMemo(
    () =>
      url
        ? {
            uri: url,
            type: "m3u8",
            startPosition: aim.current * 1000,
            bufferConfig: BUFFER,
          }
        : undefined,
    [url],
  );
  const startedAt = source ? source.startPosition / 1000 : 0;

  const clearTimer = useCallback(() => {
    turn.current += 1;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => clearTimer, [clearTimer]);

  /** `flow`: the video is already there and simply keeps running. */
  const run = useCallback(
    (toPart: number, toCut: number, flow = false, list = parts) => {
      clearTimer();
      const from = list[toPart].segs[toCut].a;
      aim.current = from;
      lastSeen.current = { t: -1, at: Date.now() };
      jumping.current = !flow;
      leaving.current = false;
      setMode("play");
      setPicked(null);
      setFirst(null);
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
      if (!flow) player.current?.seek(from, 0);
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
        afterTurn.current = false;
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

  /** The video goes on. When the next piece starts right here it simply keeps running: a jump would load it again. */
  const next = useCallback(() => {
    const here = parts[part].segs[cutIndex].b;
    const follows = (a: number) => Math.abs(a - here) < 0.05;
    if (cutIndex < parts[part].segs.length - 1)
      run(part, cutIndex + 1, follows(parts[part].segs[cutIndex + 1].a));
    else if (part < parts.length - 1) {
      setTitled(true);
      afterTurn.current = mode !== "play";
      run(part + 1, 0, follows(parts[part + 1].segs[0].a));
    } else if (short) {
      setMode("end");
      markTechniqueStage(techniqueId, "practice").catch(() => {});
    } else {
      setMode("outro");
      markWatched(techniqueId);
      useFriendsStore.getState().taskDone("VIDEO");
      markTechniqueStage(techniqueId, "learn").catch(() => {});
    }
  }, [cutIndex, part, parts, run, short, techniqueId, markWatched, mode]);

  /** The cut is over: your turn, or straight on. */
  const stop = () => {
    if (!steps.length) {
      next();
      return;
    }
    player.current?.pause();
    setMode(steps[0].ask ? "ask" : "say");
  };

  /** The next step on this picture, or on with the video. */
  const advance = (known: Picks) => {
    const to = stepsOf(cut, known)[stepIndex + 1];
    if (!to) {
      next();
      return;
    }
    leaving.current = false;
    setDone(false);
    setPicked(null);
    setFirst(null);
    setStepIndex(stepIndex + 1);
    setMode(to.ask ? "ask" : "say");
  };

  const goOn = () => {
    if (leaving.current || sliding.current) return;
    leaving.current = true;
    clearTimer();
    const mine = turn.current;
    haptics.light();
    // A question can always be passed.
    if (mode === "ask") {
      const keep = step.ask?.keep;
      const known = keep && first !== null ? { ...picks, [keep]: first } : picks;
      setPicks(known);
      advance(known);
      return;
    }
    setDone(true);
    lit.value = withTiming(1, { duration: still ? 0 : SLIDE });
    timer.current = setTimeout(
      async () => {
        await closed();
        if (mine === turn.current) advance(picks);
      },
      still ? 0 : GO_ON,
    );
  };

  const choose = (i: number) => {
    if (leaving.current || sliding.current || !step.ask) return;
    leaving.current = true;
    clearTimer();
    haptics.selection();
    setPicked(i);
    const known = step.ask.keep ? { ...picks, [step.ask.keep]: i } : picks;
    setPicks(known);
    timer.current = setTimeout(
      () => advance(known),
      step.ask.replies?.[i] ? REPLY_SHOWN : ANSWER_SHOWN,
    );
  };

  /** From the first second, whole or short. */
  const play = (onlyYou: boolean) => {
    setShort(onlyYou);
    setPicks({});
    setTitled(true);
    afterTurn.current = true;
    setArrived(false);
    run(0, 0, false, onlyYou ? justPractice(whole) : whole);
  };

  const tap = useTap(() => {
    if (mode === "play") setStopped((v) => !v);
    if (mode === "outro") setMode("end");
    if (mode === "end") play(short);
  });
  const replay = useTap(() => play(short));

  const last = lastWords(techniqueId, parts, picks);
  const bestSize = wordSize(last.words, width - spacing.xl * 2, height);
  const lifted = mode !== "play";
  // Under the Speechworks card the picture already gets ready for the end.
  const behind = mode === "outro" ? LIFT : 0;
  useEffect(() => {
    veil.value = withDelay(
      behind,
      withTiming(lifted ? 1 : 0, {
        duration: still ? 0 : LIFT,
        easing: easing.inOut,
      }),
    );
  }, [lifted, behind, still, veil]);
  /** The card is light, so what lies on it is dark until it has faded. */
  const [onCard, setOnCard] = useState(false);
  useEffect(() => {
    if (mode === "outro") {
      setOnCard(true);
      return;
    }
    const t = setTimeout(() => setOnCard(false), LIFT / 2);
    return () => clearTimeout(t);
  }, [mode]);

  // The colour leaves on your turn and your voice brings it back. Without the microphone nothing could, so it stays.
  // It also leaves at the end, until you play again.
  useEffect(() => {
    if (mode === "say" && step.do) {
      lit.value = 0;
      lit.value = withTiming(1, { duration: BREATH, easing: easing.inOut });
    } else if (mode === "say" && !allowed) lit.value = 1;
    const over = mode === "outro" || mode === "end";
    if (over) lit.value = 0;
    const on = (mode === "say" && (allowed || !!step.do)) || over;
    grey.value = withDelay(
      behind,
      withTiming(on ? 1 : 0, { duration: on ? LIFT : 200 }),
    );
    // The grey sheet costs work on every frame, so it is there only when it is seen.
    if (on) setTinted(true);
    const t = on ? null : setTimeout(() => setTinted(false), 260);
    return () => {
      if (t) clearTimeout(t);
    };
  }, [mode, allowed, lit, grey, step.do, stepIndex, behind]);

  useEffect(() => {
    if (!arrived) return;
    const t = setTimeout(() => setTitled(false), TITLE_SHOWN);
    return () => clearTimeout(t);
  }, [arrived, part]);

  // The phone does not always say that it waits for the internet, so look whether the picture moves.
  const playing =
    mode === "play" && !stopped && !moving && !failed && isFocused;
  const stats = useRef({ opened: Date.now(), startMs: 0, waits: 0, waitMs: 0 });
  useEffect(() => {
    if (!playing) {
      setWaiting(false);
      return;
    }
    lastSeen.current.at = Date.now();
    let before = false;
    const look = setInterval(() => {
      const idle = Date.now() - lastSeen.current.at;
      const now = idle > (jumping.current ? SEEK_WAIT : PLAY_WAIT);
      if (started.current && now) {
        if (!before) stats.current.waits += 1;
        stats.current.waitMs += LOOK;
      }
      before = now;
      setWaiting(now);
      if (idle > STUCK_AFTER) setStuck(true);
      else if (!now) setStuck(false);
    }, LOOK);
    return () => clearInterval(look);
  }, [playing]);
  useEffect(() => {
    const s = stats.current;
    return () => {
      track(ANALYTICS_EVENTS.LIBRARY_VIDEO_LEFT, {
        techniqueId,
        startMs: s.startMs,
        waits: s.waits,
        waitMs: s.waitMs,
      });
    };
  }, [techniqueId]);
  const dim = useSharedValue(0);
  useEffect(() => {
    dim.value = withTiming(waiting ? DIM : 0, { duration: LIFT });
  }, [waiting, dim]);
  const dimmed = useAnimatedStyle(() => ({ opacity: dim.value }));

  const yourTurn = mode === "say" || mode === "ask";
  const pan = Gesture.Pan()
    .activeOffsetY([-14, 14])
    .failOffsetX([-24, 24])
    .onUpdate((e) => {
      // On your turn and at the end a swipe up stays in the same video, so the page only gives a little.
      drag.value =
        mode !== "play" && e.translationY < 0
          ? e.translationY * 0.15
          : e.translationY;
    })
    .onEnd((e) => {
      const up = e.translationY < -90 || e.velocityY < -700;
      if (up && (yourTurn || mode === "outro" || mode === "end")) {
        drag.value = withSpring(0, spring.gentle);
        if (yourTurn) runOnJS(goOn)();
        else if (mode === "end") runOnJS(play)(!short);
        else runOnJS(setMode)("end");
      } else if (up) runOnJS(slide)(1);
      else if (e.translationY > 90 || e.velocityY > 700) runOnJS(slide)(-1);
      else drag.value = withSpring(0, spring.gentle);
    });

  const column = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          drag.value -
          base.value +
          nudge.value * (1 - Math.min(1, Math.abs(drag.value) / 24)),
      },
    ],
  }));
  // Dark until the picture is almost back down, so its lower edge never shows.
  const shade = useAnimatedStyle(() => ({
    opacity: Math.min(1, veil.value * 3),
  }));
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

  /** The line that goes on lies low, well away from what is above it. */
  const low = Math.max(insets.bottom - spacing.md, spacing.sm);
  const stepAfter = steps[stepIndex + 1];
  const cutAfter = parts[part].segs[cutIndex + 1];
  const nextLine =
    step.after ??
    (stepAfter
      ? (stepAfter.say ?? stepAfter.do ?? stepAfter.ask?.q)
      : cutAfter
        ? (yours(cutAfter, picks)?.say ?? parts[part].title)
        : parts[part + 1]?.title) ??
    (last.words ? last.name : "The end");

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
          onRetry={() => load(true)}
        />
        <BackButton top={insets.top} onPress={navigation.goBack} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: page }]}>
      {isFocused ? (
        <StatusBar barStyle={onCard ? "dark-content" : "light-content"} />
      ) : null}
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
            {...tap}
            style={[
              styles.part,
              { top: slot * height, width, height, backgroundColor: page },
            ]}
          >
            <Animated.View style={[{ width, height }, styles.isolated, lift]}>
              {source ? (
                <Video
                  ref={player}
                  source={source}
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
                  paused={mode !== "play" || stopped || moving || !isFocused}
                  ignoreSilentSwitch="ignore"
                  progressUpdateInterval={50}
                  onError={() => {
                    if (!started.current) setFailed(true);
                    else if (retried.current) setStuck(true);
                    else {
                      // The address may be too old. Once, without a word.
                      retried.current = true;
                      load(true);
                    }
                  }}
                  onLoad={() => {
                    // It opens at the right second by itself, unless you swiped while it loaded.
                    if (Math.abs(aim.current - startedAt) > 0.05)
                      player.current?.seek(aim.current, 0);
                  }}
                  onEnd={() => {
                    if (mode === "play" && !sliding.current) stop();
                  }}
                  onProgress={({ currentTime: t }) => {
                    if (t !== lastSeen.current.t)
                      lastSeen.current = { t, at: Date.now() };
                    if (
                      mode !== "play" ||
                      sliding.current ||
                      t < cut.a - 0.5 ||
                      t > cut.b + 1.2
                    )
                      return;
                    if (jumping.current && t > aim.current + 0.06) {
                      jumping.current = false;
                      retried.current = false;
                      if (!started.current)
                        stats.current.startMs =
                          Date.now() - stats.current.opened;
                      started.current = true;
                      setArrived(true);
                    }
                    if (jumping.current) return;
                    // After a break in the line it goes on from here.
                    aim.current = Math.max(cut.a, t);
                    const from = parts[part].segs[0].a;
                    const to = parts[part].segs[parts[part].segs.length - 1].b;
                    played.value = withTiming(
                      Math.min(1, (t - from) / (to - from)),
                      { duration: 80 },
                    );
                    const end = parts[part].segs[parts[part].segs.length - 1];
                    setSoon(to - t < 5 && !stepsOf(end, picks).length);
                    near.value = withTiming(
                      Math.max(0, Math.min(1, (t - to + 5) / 5)),
                      { duration: 90 },
                    );
                    if (t >= cut.b - 0.05) stop();
                  }}
                />
              ) : null}
              {arrived ? null : (
                <VideoStill source={parts[part].still} frame={frame} />
              )}
              {room}
              {tinted ? (
                <GreyOut on={grey} lit={lit} width={width} height={height} />
              ) : null}
            </Animated.View>
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: page },
                dimmed,
              ]}
            />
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
                entering={
                  afterTurn.current
                    ? FadeIn.delay(LIFT / 2).duration(260)
                    : undefined
                }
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

            {soon && !titled && mode === "play" && parts[part + 1] ? (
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
                  { top: height * WORDS, bottom: low },
                ]}
              >
                <Turn
                  text={words}
                  cue={step.cue}
                  silent={!step.say}
                  find={step.find}
                  next={nextLine}
                  level={voice.level}
                  lit={lit}
                  still={still}
                  width={width}
                  height={height}
                  onGoOn={goOn}
                  page={nudge}
                />
              </Animated.View>
            ) : null}

            {mode === "ask" && step.ask ? (
              <Animated.View
                key={`${part}-${cutIndex}-${stepIndex}`}
                entering={arrive}
                exiting={FadeOut.duration(160)}
                style={[
                  styles.dock,
                  {
                    // Four rows start lower, so the question stays off the picture. Under an order list the sign needs room.
                    bottom:
                      insets.bottom +
                      (step.ask.order
                        ? DOCK + spacing["2xl"]
                        : step.ask.rows.length > 3
                          ? spacing.lg
                          : DOCK),
                  },
                ]}
              >
                <Question
                  ask={step.ask}
                  picked={picked}
                  onPick={choose}
                  onOrder={setFirst}
                  still={still}
                />
              </Animated.View>
            ) : null}
            {mode === "ask" && first !== null ? (
              <Animated.View
                entering={FadeIn.duration(260)}
                exiting={FadeOut.duration(160)}
                style={[styles.turn, { bottom: low }]}
              >
                <NextLine text={nextLine} moving onPress={goOn} />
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
                style={[styles.replay, { top: height * REPLAY - PLAY / 2 }]}
              >
                <Pressable
                  {...replay}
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
                style={[
                  styles.turn,
                  styles.end,
                  { top: height * WORDS, bottom: low },
                ]}
              >
                <View>
                  {last.words ? (
                    <>
                      <Text variant="title" color="accent" style={styles.your}>
                        {last.name}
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
                        {last.words}
                      </Text>
                    </>
                  ) : null}
                </View>
                <NextLine
                  text={short ? "Whole video" : "Just practice"}
                  moving
                  onPress={() => play(!short)}
                  page={nudge}
                />
              </Animated.View>
            ) : null}
          </Pressable>
          {neighbour(1)}
          {/* On your turn the page lifts a little. The room goes on below it, so no edge shows. */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.part,
              { top: (slot + 1) * height, width, height: UNDER },
              shade,
            ]}
          >
            <Image
              source={ROOMS[techniqueId].dusk}
              resizeMode="stretch"
              style={[
                styles.layer,
                { left: 0, bottom: 0, width, height: height * (1 - DUSK) },
              ]}
              fadeDuration={0}
            />
          </Animated.View>
        </Animated.View>
      </GestureDetector>

      {!short && part === parts.length - 1 ? (
        <Outro
          on={mode === "outro"}
          paused={!isFocused}
          still={still}
          onDone={() => setMode((m) => (m === "outro" ? "end" : m))}
        />
      ) : null}

      {stuck && playing ? (
        <Animated.View
          entering={FadeIn.duration(260)}
          exiting={FadeOut.duration(160)}
          style={[styles.retry, { bottom: insets.bottom + DOCK }]}
        >
          <IconButton
            name={icons.retry}
            size={RETRY}
            onPress={() => load(true)}
            accessibilityLabel="Try again"
          />
        </Animated.View>
      ) : null}

      {onCard ? null : (
        <Animated.View pointerEvents="none" style={[styles.marks, dots]}>
          <PartMarks
            count={parts.length}
            now={part}
            played={played}
            waiting={waiting}
          />
        </Animated.View>
      )}
      <BackButton top={insets.top} onPress={navigation.goBack} dark={onCard} />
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

const BackButton: React.FC<{
  top: number;
  onPress: () => void;
  /** On the light card at the end. */
  dark?: boolean;
}> = ({ top, onPress, dark = false }) => {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={[styles.back, { top: top + spacing.sm }]}
    >
      <Icon
        name={icons.back}
        size={size.iconLg}
        color={dark ? colors.text.onInverse : colors.text.primary}
      />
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
  end: { justifyContent: "space-between" },
  retry: { position: "absolute", right: spacing.xl },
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
