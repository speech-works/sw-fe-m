import { useIsFocused, useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StatusBar, StyleSheet, View } from "react-native";

import type { ProgramGoal } from "../../api/programGoals/types";
import {
  answerWhatNext,
  getNextPrograms,
  getWhatNext,
  type ComingUp,
  type NextProgram,
} from "../../api/whatNext";
import PressableScale from "../../components/PressableScale";
import { CoverBook } from "../../components/ProgramCoverArt";
import ScreenView from "../../components/ScreenView";
import {
  Button,
  ChoiceList,
  Divider,
  Icon,
  IconButton,
  SchemeStatusBar,
  Text,
  borderWidth,
  icons,
  radius,
  space,
  spacing,
  useTheme,
  OnCard,
} from "../../design-system";
import type { ExploreStackRouteProp } from "../../navigators/stacks/ExploreStack/types";
import { openFriend } from "../../components/Friends/pieces";
import { useFriendsStore, wakingFriend } from "../../stores/friends";
import { goHome } from "../../util/functions/navigation";
import { programCoverFor } from "../../util/packs/programCover";
import { DoneStage, type DoneStageHandle } from "../Academy/DailyPractice/components/DonePractice/DoneStage";
import { StepBox } from "../Academy/DailyPractice/components/DonePractice/StepBox";
import { FearLine, GoalLine } from "./Reach/GoalLine";

const COMING_UP: { key: ComingUp; label: string }[] = [
  { key: "INTERVIEW", label: "An interview" },
  { key: "HARD_TALK", label: "A hard talk with someone" },
  { key: "DATE", label: "A date" },
  { key: "TELLING", label: "Telling someone I stutter" },
  { key: "NOTHING", label: "Nothing right now" },
];

const COVER_W = 56;
/** Room for the longest step on a small phone, so he keeps one size. */
const PIP_MAX = 180;
/** The tapped answer stays in view for a moment. */
const ANSWER_SHOWN_MS = 280;
/** After this long they go home, and nothing holds them up. */
const LONGEST_WAIT_MS = 6000;
const after = <T,>(ms: number, value: T) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

type Step = "done" | "soon" | "next";

interface Props {
  packId: string;
  goals: ProgramGoal[];
  /** Opened from Home's card: they finished before, so only the question is left. */
  questionOnly?: boolean;
}

/**
 * The end of a program: what they did with their own goals, then "What next?"
 * (master plan 13). The server decides whether to ask at all, and which programs
 * fit. No program fits, or nothing loads: they simply go home.
 */
export const ProgramEnding: React.FC<Props> = ({ packId, goals, questionOnly = false }) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const isFocused = useIsFocused();
  const stage = useRef<DoneStageHandle>(null);
  const [step, setStep] = useState<Step>(questionOnly ? "soon" : "done");
  const [title, setTitle] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const [comingUp, setComingUp] = useState<ComingUp | null>(null);
  const [programs, setPrograms] = useState<NextProgram[]>([]);
  const busy = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    if (!questionOnly) useFriendsStore.getState().finishProgram(packId);
    void Promise.race([getWhatNext(packId).catch(() => null), after(LONGEST_WAIT_MS, null)]).then((state) => {
      if (!alive.current) return;
      // An old card on Home: it was answered already, or today is a hard day.
      if (questionOnly && state && !state.ask) return goHome();
      setTitle(state?.title ?? "the program");
      setAsk(!!state?.ask);
    });
    return () => {
      alive.current = false;
    };
  }, [packId, questionOnly]);

  const heading =
    step === "done" ? `You finished\n${title ?? ""}` : step === "soon" ? "Is something coming up?" : "What next?";
  useEffect(() => {
    if (step !== "done") AccessibilityInfo.announceForAccessibility(heading);
  }, [step, heading]);

  /** The last day wakes the charm of the friend who came with this program, then things go on as before. */
  const goOn = () => {
    const friend = wakingFriend(packId);
    if (ask) setStep("soon");
    else goHome();
    if (friend) openFriend({ wake: friend });
  };

  const pick = async (answer: ComingUp) => {
    if (busy.current) return;
    busy.current = true;
    setComingUp(answer);
    void stage.current?.react();
    const [found] = await Promise.all([
      Promise.race([getNextPrograms(packId, answer).catch(() => []), after<NextProgram[]>(LONGEST_WAIT_MS, [])]),
      after(ANSWER_SHOWN_MS, null),
    ]);
    if (!alive.current) return;
    busy.current = false;
    if (!found.length) return goHome();
    setPrograms(found);
    setStep("next");
  };

  const choose = (program: NextProgram | null) => {
    void answerWhatNext(packId, program?.packId ?? null).catch(() => undefined);
    if (!program) return goHome();
    navigation.navigate("ProgramDetail", { catalogKey: program.catalogKey, packId: program.packId });
  };

  return (
    <ScreenView style={styles.screen}>
      {isFocused ? (
        <StatusBar barStyle="dark-content" backgroundColor={colors.action.primary} />
      ) : (
        <SchemeStatusBar />
      )}
      <DoneStage
        ref={stage}
        pageColor={colors.action.primary}
        pipMax={PIP_MAX}
        // From Home they may look and leave. At the end of the program there is only forward.
        top={
          questionOnly ? (
            <View style={styles.top}>
              <IconButton name={icons.back} onPress={goHome} accessibilityLabel="Go back" />
            </View>
          ) : null
        }
        onReady={() => {
          if (!questionOnly) void stage.current?.play("program-finished").catch(() => undefined);
        }}
      >
        <StepBox step={step}>
          <Text variant="h1" color="primary" center accessibilityRole="header">
            {heading}
          </Text>

          {step === "done" ? (
            <>
              {goals.length ? (
                <View
                  style={[
                    styles.goals,
                    { backgroundColor: colors.surface.nestedCard, borderColor: colors.border.default },
                  ]}
                >
                  <OnCard value={false}>{goals.map((goal, i) => (
                    <React.Fragment key={goal.id}>
                      {i > 0 ? <Divider /> : null}
                      {goal.answerType === "prediction" ? <FearLine goal={goal} /> : <GoalLine goal={goal} />}
                    </React.Fragment>
                  ))}</OnCard>
                </View>
              ) : null}
              <Button
                label={ask ? "What next?" : "Done"}
                rightIcon={ask ? icons.forward : undefined}
                loading={title === null}
                onPress={goOn}
              />
            </>
          ) : null}

          {step === "soon" ? (
            <ChoiceList
              options={COMING_UP}
              selected={comingUp ? [comingUp] : []}
              onToggle={(key) => void pick(key as ComingUp)}
            />
          ) : null}

          {step === "next" ? (
            <>
              <View style={styles.programs}>
                {programs.map((program) => {
                  const cover = programCoverFor(program.catalogKey);
                  const meta = program.owned ? "Yours, free" : `${program.days} days`;
                  return (
                    <PressableScale
                      key={program.packId}
                      onPress={() => choose(program)}
                      accessibilityRole="button"
                      accessibilityLabel={`${program.title}. ${meta}. ${program.reason}`}
                      style={[
                        styles.program,
                        { backgroundColor: colors.surface.controlOnCard, borderColor: colors.border.default },
                      ]}
                    >
                      {cover ? <CoverBook cover={cover} width={COVER_W} radius={radius.sm} /> : null}
                      <View style={styles.words}>
                        <Text variant="title" color="primary">
                          {program.title}
                        </Text>
                        <Text variant="bodySm" color="secondary">
                          {program.reason}
                        </Text>
                        <Text variant="caption" color="secondary">
                          {meta}
                        </Text>
                      </View>
                      <Icon name={icons.forward} size={20} color={colors.text.secondary} />
                    </PressableScale>
                  );
                })}
              </View>
              <Button variant="secondary" label="Not now" onPress={() => choose(null)} />
            </>
          ) : null}
        </StepBox>
      </DoneStage>
    </ScreenView>
  );
};

/** A program without goals ends here, and Home's card opens it at the question. */
const ProgramEndingScreen = () => {
  const { packId, questionOnly } = useRoute<ExploreStackRouteProp<"ProgramEnding">>().params;
  return <ProgramEnding packId={packId} goals={[]} questionOnly={questionOnly} />;
};

export default ProgramEndingScreen;

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 0, paddingTop: 0 },
  top: { paddingHorizontal: space.screenX, paddingTop: spacing.sm },
  goals: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radius.input,
    borderWidth: borderWidth.hairline,
  },
  programs: { gap: spacing.md },
  program: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.input,
    borderWidth: borderWidth.hairline,
  },
  words: { flex: 1, gap: spacing.xs },
});
