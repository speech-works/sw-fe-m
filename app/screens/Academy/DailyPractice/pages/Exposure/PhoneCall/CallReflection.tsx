import { useIsFocused, useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StatusBar, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  answerProgramLine,
  saveCallReflection,
  type CallFelt,
  type CallHardest,
  type CallReflectionResult,
} from "../../../../../../api/weeklyCall";
import { CoverBook } from "../../../../../../components/ProgramCoverArt";
import ScreenView from "../../../../../../components/ScreenView";
import {
  Button,
  ChoiceList,
  SchemeStatusBar,
  Text,
  TextLink,
  duration,
  easing,
  icons,
  radius,
  spacing,
  useMotion,
} from "../../../../../../design-system";
import { programCoverFor } from "../../../../../../util/packs/programCover";
import {
  DoneStage,
  type DoneStageHandle,
} from "../../../components/DonePractice/DoneStage";

const FELT: { key: CallFelt; label: string }[] = [
  { key: "GOOD", label: "Good" },
  { key: "OK", label: "OK" },
  { key: "HARD", label: "Hard" },
];

const HARDEST: { key: CallHardest; label: string }[] = [
  { key: "STUCK", label: "Getting stuck while I speak" },
  { key: "FEAR", label: "The fear before I speak" },
  { key: "SWAPPED", label: "I swapped or skipped words" },
  { key: "THOUGHTS", label: "My thoughts after" },
  { key: "NOTHING", label: "Nothing today" },
];

/** Why this program: it is about what they just tapped. */
const PROGRAM_ABOUT: Record<CallHardest, string> = {
  STUCK: "About getting stuck",
  FEAR: "About the fear before",
  SWAPPED: "About swapping words",
  THOUGHTS: "About the thoughts after",
  NOTHING: "",
};

const COVER_W = 84;
/** Room for the longest list on a small phone, so he never shrinks between two questions. */
const PIP_MAX = 200;
/** The tapped answer stays in view for a moment before the next question. */
const ANSWER_SHOWN_MS = 280;
/** A spinner only when saving takes long enough to notice. */
const SLOW_MS = 600;
/** Then they go on, and the answer is saved behind them if it still can be. */
const LONGEST_WAIT_MS = 6000;
const after = <T,>(ms: number, value: T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

type Step = "felt" | "hardest" | "hard" | "program" | "next";

const TITLE: Record<Exclude<Step, "program" | "next">, string> = {
  felt: "How was the call?",
  hardest: "What was hardest?",
  hard: "That was a hard call.\nYou still did it.",
};

interface Props {
  practiceActivityId: string;
  /** The situation of this call. */
  practiceId?: string;
  pageColor: string;
  onContinue: () => void;
}

/**
 * After a call and its report: how it was, what was hardest, and at most one
 * program about exactly that (master plan 13). A hard call gets no program, only
 * the choice of an easier one next time. The server decides whether a program may
 * be shown at all. Nothing here can hold anyone up: if the answer cannot be saved,
 * the done page simply comes next.
 */
const CallReflection: React.FC<Props> = ({
  practiceActivityId,
  practiceId,
  pageColor,
  onContinue,
}) => {
  const navigation = useNavigation<any>();
  const isFocused = useIsFocused();
  const stage = useRef<DoneStageHandle>(null);
  const [step, setStep] = useState<Step>("felt");
  const [felt, setFelt] = useState<CallFelt | null>(null);
  const [hardest, setHardest] = useState<CallHardest | null>(null);
  const [nextSituation, setNextSituation] = useState<"EASIER" | "SAME" | null>(
    null,
  );
  const [result, setResult] = useState<CallReflectionResult | null>(null);
  const [slow, setSlow] = useState(false);
  /** One answer at a time: a second tap while the first is on its way does nothing. */
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const title =
    step === "program"
      ? PROGRAM_ABOUT[hardest ?? "NOTHING"]
      : step === "next"
        ? (result?.situation?.name ?? "")
        : TITLE[step];
  const firstTitle = useRef(true);
  useEffect(() => {
    if (firstTitle.current) firstTitle.current = false;
    else
      AccessibilityInfo.announceForAccessibility(
        step === "next" ? `Next week: ${title}` : title,
      );
  }, [step, title]);

  const pickFelt = (answer: CallFelt) => {
    if (busy.current) return;
    busy.current = true;
    setFelt(answer);
    void stage.current?.react();
    setTimeout(() => {
      busy.current = false;
      if (alive.current) setStep(answer === "HARD" ? "hard" : "hardest");
    }, ANSWER_SHOWN_MS);
  };

  const save = async (
    answer: { hardest: CallHardest } | { nextSituation: "EASIER" | "SAME" },
  ) => {
    if (busy.current || !felt) return;
    busy.current = true;
    if ("hardest" in answer) setHardest(answer.hardest);
    else setNextSituation(answer.nextSituation);
    void stage.current?.react();
    const input = { practiceActivityId, felt, ...answer };
    const spinner = setTimeout(() => alive.current && setSlow(true), SLOW_MS);
    const [saved] = await Promise.all([
      Promise.race([
        saveCallReflection(input)
          .catch(() => saveCallReflection(input))
          .catch(() => null),
        after(LONGEST_WAIT_MS, null),
      ]),
      after(ANSWER_SHOWN_MS, null),
    ]);
    clearTimeout(spinner);
    if (!alive.current) return;
    busy.current = false;
    if (saved?.program) {
      setResult(saved);
      setStep("program");
    } else if (saved?.situation) {
      setResult(saved);
      setStep("next");
    } else onContinue();
  };

  /** Back from the program: the done page, not this question again. */
  const opened = useRef(false);
  useEffect(
    () =>
      navigation.addListener("focus", () => {
        if (opened.current) onContinue();
      }),
    [navigation, onContinue],
  );
  const program = result?.program ?? null;
  /** They asked for an easier one, and this one is as easy as it gets. */
  const alreadyEasiest =
    nextSituation === "EASIER" &&
    !!practiceId &&
    result?.situation?.practiceId === practiceId;
  const cover = programCoverFor(program?.catalogKey);
  const answerLine = (answer: "OPEN" | "LATER") => {
    if (!program || opened.current) return;
    void answerProgramLine(practiceActivityId, answer).catch(() => undefined);
    if (answer === "LATER") return onContinue();
    opened.current = true;
    navigation.navigate("ProgramDetail", {
      catalogKey: program.catalogKey,
      packId: program.packId,
    });
  };

  return (
    <ScreenView style={styles.screen}>
      {/* The program opens over this screen, and dark numbers cannot be read there. */}
      {isFocused ? (
        <StatusBar barStyle="dark-content" backgroundColor={pageColor} />
      ) : (
        <SchemeStatusBar />
      )}
      <DoneStage ref={stage} pageColor={pageColor} pipMax={PIP_MAX}>
        <StepBox step={step}>
          <View style={styles.words}>
            {step === "next" ? (
              <Text variant="title" color="secondary" center>
                Next week
              </Text>
            ) : null}
            <Text
              variant="h1"
              color="primary"
              center
              accessibilityRole="header"
            >
              {title}
            </Text>
            {step === "hard" ? (
              <Text variant="body" color="secondary" center>
                Next week, do you want an easier situation?
              </Text>
            ) : null}
            {step === "next" && alreadyEasiest ? (
              <Text variant="body" color="secondary" center>
                This is the easiest one we have.
              </Text>
            ) : null}
          </View>

          {step === "felt" ? (
            <>
              <ChoiceList
                options={FELT}
                selected={felt ? [felt] : []}
                onToggle={(key) => pickFelt(key as CallFelt)}
              />
              <TextLink
                label="Skip"
                variant="body"
                color="secondary"
                onPress={onContinue}
              />
            </>
          ) : null}

          {step === "hardest" ? (
            <ChoiceList
              options={HARDEST}
              selected={hardest ? [hardest] : []}
              onToggle={(key) => void save({ hardest: key as CallHardest })}
            />
          ) : null}

          {step === "hard" ? (
            <View style={styles.actions}>
              <Button
                label="Yes, easier"
                loading={slow && nextSituation === "EASIER"}
                onPress={() => void save({ nextSituation: "EASIER" })}
              />
              <Button
                variant="secondary"
                label="Keep this one"
                loading={slow && nextSituation === "SAME"}
                onPress={() => void save({ nextSituation: "SAME" })}
              />
            </View>
          ) : null}

          {step === "program" && program ? (
            <>
              <View style={styles.program}>
                {cover ? (
                  <CoverBook
                    cover={cover}
                    width={COVER_W}
                    radius={radius.input}
                  />
                ) : null}
                <View style={styles.programWords}>
                  <Text variant="h2" color="primary">
                    {program.title}
                  </Text>
                  <Text variant="body" color="secondary">
                    {program.owned
                      ? "You have this program"
                      : `${program.days} days`}
                  </Text>
                </View>
              </View>
              <View style={styles.actions}>
                <Button
                  label="See the program"
                  rightIcon={icons.forward}
                  onPress={() => answerLine("OPEN")}
                />
                <Button
                  variant="secondary"
                  label="Not now"
                  onPress={() => answerLine("LATER")}
                />
              </View>
            </>
          ) : null}

          {step === "next" ? (
            <Button
              label="Continue"
              rightIcon={icons.forward}
              onPress={onContinue}
            />
          ) : null}
        </StepBox>
      </DoneStage>
    </ScreenView>
  );
};

/** The sheet grows and shrinks to the next step, and he moves with its edge. */
const StepBox: React.FC<{ step: Step; children: React.ReactNode }> = ({
  step,
  children,
}) => {
  const { reduced } = useMotion();
  const height = useSharedValue(-1);
  const shown = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    shown.value = 0;
    shown.value = withTiming(1, {
      duration: duration.reveal,
      easing: easing.out,
    });
  }, [shown, step]);
  const onHeight = useCallback(
    (h: number) => {
      height.value =
        height.value < 0 || reduced
          ? h
          : withTiming(h, { duration: duration.reveal, easing: easing.out });
    },
    [height, reduced],
  );
  const box = useAnimatedStyle(() =>
    height.value < 0 ? {} : { height: height.value },
  );
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));
  return (
    <Animated.View style={box}>
      <Animated.View
        style={[styles.step, fade]}
        onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 0, paddingTop: 0 },
  step: { gap: spacing["2xl"], flexShrink: 0 },
  words: { gap: spacing.md },
  actions: { gap: spacing.md },
  program: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  programWords: { flex: 1, gap: spacing.xs },
});

export default CallReflection;
