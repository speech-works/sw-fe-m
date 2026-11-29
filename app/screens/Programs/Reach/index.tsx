import { useFocusEffect, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Directions, Gesture, GestureDetector } from "react-native-gesture-handler";
import { getKeepsakes } from "../../../api/keepsakes";
import { Keepsake } from "../../../api/keepsakes/types";
import { getAllProgramGoals } from "../../../api/programGoals";
import { GoalBlock, ProgramGoal } from "../../../api/programGoals/types";
import PressableScale from "../../../components/PressableScale";
import {
  Card,
  Icon,
  Page,
  Spinner,
  TabDock,
  Text,
  icons,
  space,
  spacing,
  useTheme,
} from "../../../design-system";
import { ExploreStackNavigationProp } from "../../../navigators/stacks/ExploreStack/types";
import { FurthestMoment } from "../FurthestMoment";
import { formatShortDate } from "../GoalsReport/labels";
import { AnswerSaved, AnswerSheet } from "./AnswerSheet";
import { FearLine, GoalLine } from "./GoalLine";
import { KeepsakeDeck } from "./KeepsakeDeck";
import { LatestWin, latestWin } from "./LatestWin";
import { LockedState } from "./LockedState";
import { PipWaiting } from "../../../components/Pip/PipWaiting";

/**
 * ===========================================================================
 * REACH: what they said they would do, and what happened
 * ---------------------------------------------------------------------------
 * One block per program run. Their words, their order, their dates.
 *
 * ── NOTHING IS SCORED, ANYWHERE ────────────────────────────────────────────
 * No percentage, no rate, no total across programs. The user chose these goals
 * themselves, so any score would rank somebody who named three hard things
 * below somebody who named three easy ones, and the person best served by this
 * screen is exactly the one who named the hard things.
 *
 * ── AND NOTHING IS ORDERED ACROSS PROGRAMS ─────────────────────────────────
 * Inside one program the order is theirs: they were asked which they would do
 * first and they answered. Across programs they were never asked, so the blocks
 * run newest first by date and nothing pretends otherwise.
 *
 * ── A RUN IS A BLOCK ───────────────────────────────────────────────────────
 * Two runs of the same program are two blocks. They were two different sets of
 * goals, usually aimed at different people or different calls, and merging them
 * would read as one long list of things half-done.
 *
 * ── TWO HALVES, ONE PRINCIPLE ──────────────────────────────────────────────
 * Goals are what they said they would do. Cards are what they wrote down and
 * keep: their line, their plan, their routine. Both are the user's own words
 * handed back, which is why they share a screen and why neither is scored.
 *
 * The tabs are shown even when one side is empty, and each side says its own
 * emptiness in its own words. Hiding a tab because it has nothing in it makes
 * the screen change shape under somebody between two visits, and leaves them no
 * way to find out that cards exist at all.
 * ===========================================================================
 */
type ReachTab = "Goals" | "Cards";
const REACH_TABS = [
  { key: "Goals" as ReachTab, label: "Goals", icon: icons.checklist },
  { key: "Cards" as ReachTab, label: "Cards", icon: icons.keepsakeCard },
];
const ReachScreen = () => {
  const navigation = useNavigation<ExploreStackNavigationProp<"Reach">>();
  const { colors } = useTheme();
  const [blocks, setBlocks] = useState<GoalBlock[] | null>(null);
  const [keepsakes, setKeepsakes] = useState<Keepsake[] | null>(null);
  const [tab, setTab] = useState<ReachTab>("Goals");
  /** The open goal being answered in the sheet. */
  const [answering, setAnswering] = useState<ProgramGoal | null>(null);
  /** Their furthest yet, waiting for the sheet to finish closing. */
  const [pendingMoment, setPendingMoment] = useState<{ goal: ProgramGoal; xp: number } | null>(null);
  const [moment, setMoment] = useState<{ goal: ProgramGoal; xp: number } | null>(null);

  const openProgram = (catalogKey: string, packId: string | null) =>
    navigation.navigate("ProgramDetail", { catalogKey, packId });

  // The answer lands in place, so the row changes under their finger rather
  // than after a reload. Refocusing fetches the server's copy anyway.
  const onSaved = ({ goal, furthest }: AnswerSaved) => {
    setBlocks((cur) =>
      cur?.map((block) => ({
        ...block,
        goals: block.goals.map((g) => (g.id === goal.id ? goal : g)),
      })) ?? cur,
    );
    if (furthest) setPendingMoment({ goal, xp: furthest.xp });
    setAnswering(null);
  };

  // Horizontal fling between Goals/Cards, matching the app's other in-page
  // TabDock switchers (e.g. Avatar Studio) — a swipe on the content, not just
  // a tap on the dock. Only two tabs, so a fling in either direction just
  // flips the current one.
  const flipTab = () => setTab((cur) => (cur === "Goals" ? "Cards" : "Goals"));
  const tabSwipe = Gesture.Race(
    Gesture.Fling().direction(Directions.LEFT).numberOfPointers(1).runOnJS(true).onEnd(flipTab),
    Gesture.Fling().direction(Directions.RIGHT).numberOfPointers(1).runOnJS(true).onEnd(flipTab),
  );

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getAllProgramGoals()
        .then((data) => alive && setBlocks(data))
        // An empty record and a failed request look the same on this screen,
        // which is wrong, but the alternative is an error page over somebody's
        // own words. Refocusing retries.
        .catch(() => alive && setBlocks([]));
      getKeepsakes()
        .then((data) => alive && setKeepsakes(data))
        .catch(() => alive && setKeepsakes([]));
      return () => {
        alive = false;
      };
    }, []),
  );

  if (blocks === null || keepsakes === null) {
    return (
      <Page title="Reach" onBack={() => navigation.goBack()}>
        <View style={styles.centre}>
          <Spinner />
        </View>
      </Page>
    );
  }

  // Only when BOTH halves are empty has the user genuinely not started. With
  // goals but no cards, the tabs still belong on screen: a card arrives on the
  // last day of a program, and somebody mid-way through should be able to see
  // that it is coming.
  if (blocks.length === 0 && keepsakes.length === 0) {
    return (
      <Page
        title="Reach"
        description="Things you said you would do, and what happened."
        onBack={() => navigation.goBack()}
      >
        <LockedState onBrowse={() => navigation.navigate("Programs")} />
      </Page>
    );
  }

  const win = latestWin(blocks);

  return (
    <Page
      title="Reach"
      description="What you said you'd do, and what happened."
      onBack={() => navigation.goBack()}
    >
      {win ? <LatestWin goal={win.goal} packTitle={win.packTitle} /> : null}

      <View style={styles.tabs}>
        <TabDock
          inline
          fitContent
          labelAll
          accessibilityLabel="Reach tabs"
          items={REACH_TABS}
          activeKey={tab}
          onSelect={(key) => setTab(key as ReachTab)}
        />
      </View>

      {tab === "Cards" ? (
        keepsakes.length === 0 ? (
          <GestureDetector gesture={tabSwipe}>
            <View>
              <PipWaiting
                kind="empty"
                which="goldfish"
                title="No cards yet"
                label="Programs that end with something to keep leave it here. Your line, your plan, in your own words."
              />
            </View>
          </GestureDetector>
        ) : (
          // The deck is already its own horizontal swipe (one keepsake to the
          // next), so it's left OUT of the tab-flip gesture below — the same
          // fast swipe would otherwise fight the carousel for the touch.
          <KeepsakeDeck keepsakes={keepsakes} onOpenProgram={openProgram} />
        )
      ) : (
        <GestureDetector gesture={tabSwipe}>
          {/* The gesture needs one child, so this View stands between Page and
              the cards and takes Page's gap with it. It gives the gap back. */}
          <View style={styles.list}>
            {blocks.length === 0 ? (
              <PipWaiting
                kind="empty"
                which="snail"
                title="No goals yet"
                label="Programs that ask what you want to do will show your answers here."
              />
            ) : (
              blocks.map((block, i) => {
                const fears = block.goals.length > 0 &&
                  block.goals.every((g) => g.answerType === "prediction");
                const started = formatShortDate(block.startedAt);
                const title = (
                  <Text variant="h3" color="primary" style={styles.title}>
                    {block.packTitle}
                  </Text>
                );
                return (
                  <Card key={`${block.packId}-${i}`} style={styles.block}>
                    {/* The title opens the program, when the server says which
                        one (review R7). Older servers send no catalogKey, and
                        then it is only a title. */}
                    {block.catalogKey ? (
                      <PressableScale
                        onPress={() => openProgram(block.catalogKey!, block.packId)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${block.packTitle}`}
                        style={styles.titleRow}
                      >
                        {title}
                        <Icon name={icons.chevronRight} size={18} color={colors.text.tertiary} />
                      </PressableScale>
                    ) : (
                      title
                    )}
                    {started ? (
                      <Text variant="caption" color="tertiary">
                        {`Started ${started}`}
                      </Text>
                    ) : null}
                    {fears ? (
                      <Text variant="bodySm" color="secondary" style={styles.fearsLine}>
                        What you feared, and what happened.
                      </Text>
                    ) : null}
                    {/* The question is kept next to the answers on purpose. Months later
                        "the landlord" means nothing without "name 3 calls you keep
                        putting off" above it, and the wording is the one they were
                        actually shown, not whatever the program asks today. */}
                    <Text variant="caption" color="tertiary" style={styles.question}>
                      {block.question}
                    </Text>

                    {block.goals.map((goal) =>
                      goal.answerType === "prediction" ? (
                        <FearLine
                          key={goal.id}
                          goal={goal}
                          onPress={goal.closedAt ? undefined : () => setAnswering(goal)}
                        />
                      ) : (
                        <GoalLine
                          key={goal.id}
                          goal={goal}
                          onPress={goal.closedAt ? undefined : () => setAnswering(goal)}
                        />
                      ),
                    )}
                  </Card>
                );
              })
            )}
          </View>
        </GestureDetector>
      )}

      <AnswerSheet
        goal={answering}
        onClose={() => setAnswering(null)}
        onSaved={onSaved}
        onDismissed={() => {
          if (!pendingMoment) return;
          setMoment(pendingMoment);
          setPendingMoment(null);
        }}
      />
      {/* Mounted only once the sheet has gone: two live native modals freeze
          touches on iOS. The sheet's own close is what releases it. */}
      <FurthestMoment
        visible={!!moment}
        goalText={moment?.goal.text ?? ""}
        xpAwarded={moment?.xp ?? 0}
        onClose={() => setMoment(null)}
      />
    </Page>
  );
};

const styles = StyleSheet.create({
  centre: { paddingVertical: space.sectionGap },
  tabs: { marginBottom: spacing.lg },
  list: { gap: space.groupGap },
  block: { gap: spacing.xs },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  title: { flexShrink: 1 },
  fearsLine: { marginTop: spacing.xs },
  question: { marginBottom: spacing.sm },
});

export default ReachScreen;
