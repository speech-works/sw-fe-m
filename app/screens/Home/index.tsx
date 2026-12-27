import React, { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { InteractionManager, RefreshControl, View } from "react-native";
import { FxFront, FxFrontHost } from "../../components/Pip/fx/FxPortal";
import { getMyUser } from "../../api/users";
import { showSuccessBottomSheet } from "../../util/functions/bottomSheet";
import OnboardingReminderCard from "../../components/OnboardingReminderCard";
import { START_QUESTIONS, answeredCount, nextQuestion } from "../../constants/startQuestions";
import { openOnboarding } from "../../util/functions/openOnboarding";
import { useMoodCheckStore } from "../../stores/mood";
import { useOnboardingDraftStore } from "../../stores/onboardingDraft";
import { useUserStore } from "../../stores/user";
import MoodCheckPopup from "../Academy/components/MoodCheck/MoodCheckPopup";
import NotificationPermissionPrompt from "../../components/NotificationPermissionPrompt";
import { IdentityBlock } from "./components/IdentityBlock";
import ReachRow from "./components/ReachRow";
import { rowRepeatsPlanCard } from "./components/ReachRow/state";
import {
  WaitingGoalCard,
  isDismissedToday,
} from "./components/WaitingGoalCard";
import { getReachSummary } from "../../api/programGoals";
import { ReachSummary } from "../../api/programGoals/types";
import { getHomeMoment, type HomeMoment } from "../../api/moments";
import { MomentCard } from "./components/MomentCard";
import NewVideo from "./components/NewVideo";
import MoodCheckBanner from "./components/MoodCheckBanner";
import { FriendCards } from "../../components/Friends/FriendCards";
import { useFriendsStore } from "../../stores/friends";
import ForYouCarousel from "../../components/Dashboard/ForYouCarousel";
import {
  Page,
  Carousel,
  Text,
  useTheme,
  makeStyles,
  space,
  radius,
} from "../../design-system";


const Home = () => {
  const { colors } = useTheme();
  const styles = useStyles();
  const { user, setUser } = useUserStore();
  const { hasRecordedToday, syncFromServer, _hasHydrated } =
    useMoodCheckStore();

  // Hide the mood card if another phone already answered today.
  // (D2, 10 Nov 2026)
  useEffect(() => {
    if (_hasHydrated) void syncFromServer();
  }, [_hasHydrated, syncFromServer]);

  const startAnswers = useOnboardingDraftStore((s) => s.answers);
  const startSaved = useOnboardingDraftStore((s) => s.completedAt !== null);

  const [interactionsDone, setInteractionsDone] = useState(false);

  // Pagination & Visibility Logic (Derived State)
  //
  // Not while finished answers are on their way to the server.
  const showOnboarding = user && !user.hasCompletedOnboarding && !startSaved;
  const showMoodCheck = !hasRecordedToday;

  /**
   * ONE FETCH, TWO SURFACES.
   *
   * Home owns this rather than each component fetching for itself, for the
   * reason the For-you shelf already learned the hard way: a card that reserves
   * space and then renders null costs the fold. The waiting-goal card is only
   * pushed into the rotation once we KNOW there is a goal to put in it, so a
   * user with none never has a slot held open for one.
   *
   * ReachRow reads the same object, so the row and the card can never disagree
   * about what is outstanding.
   */
  const [reach, setReach] = useState<ReachSummary | null>(null);
  const [waitingHidden, setWaitingHidden] = useState(true);

  const reachRequest = useRef(0);
  const loadReach = useCallback(async () => {
    const request = ++reachRequest.current;
    try {
      const summary = await getReachSummary();
      if (request !== reachRequest.current) return;
      setReach(summary);
      // "Still not yet" hides it for the rest of the day. Checked here so
      // the card is never pushed and then withdrawn on the next frame.
      const goal = summary.oldestWaiting;
      const hidden = !goal || (await isDismissedToday(goal.id));
      if (request === reachRequest.current) setWaitingHidden(hidden);
    } catch {
      /* Both surfaces are absent rather than broken. */
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadReach();
      return () => {
        reachRequest.current += 1;
      };
    }, [loadReach]),
  );

  // A hard moment that is near, or one to ask about. The last answer to arrive wins.
  const [moment, setMoment] = useState<HomeMoment | null>(null);
  useFocusEffect(
    useCallback(() => {
      let left = false;
      getHomeMoment()
        .then((next) => !left && setMoment(next))
        .catch(() => undefined);
      return () => {
        left = true;
      };
    }, []),
  );

  // Answered. Without a fresh summary the row comes back under the old plan.
  const onGoalDone = useCallback(() => {
    setWaitingHidden(true);
    void loadReach();
  }, [loadReach]);

  // A plan whose day has come sits above the shelf, on its own. The morning
  // reminder opens Home, and the card that asks how it went must be the one
  // they see, not one below the fold. A goal with no day stays in the rotation:
  // "No rush" is not a thing to put first every morning.
  const planDue =
    reach?.oldestWaiting?.report === "PLANNED" && !waitingHidden;

  const cards: string[] = [];
  if (showOnboarding) cards.push("onboarding");

  // Before the mood check: this is a standing thing about their life, and the mood check is today's
  // business that comes back tomorrow.
  if (reach?.oldestWaiting && !waitingHidden && !planDue) cards.push("goal");

  if (showMoodCheck) cards.push("mood");

  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => {
      setInteractionsDone(true);
    });
    return () => task.cancel();
  }, []);

  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const oldLevel = user?.level;
      const freshUser = await getMyUser();
      setUser(freshUser);

      // Detect regression
      if (
        oldLevel &&
        // With the friends game on, no level is shown anywhere.
        !useFriendsStore.getState().on &&
        freshUser.level !== undefined &&
        freshUser.level < oldLevel
      ) {
        // Was `Toast.show`, which rendered NOTHING: the toast root is
        // commented out in App.tsx, so this message has never once been seen.
        // OutcomeModal is mounted and works.
        showSuccessBottomSheet(
          "Level adjusted",
          "Your level settled after a sync. Every practice grows it again.",
        );
      }

      setRefreshKey((prev) => prev + 1);
    } catch (error) {
      console.error("Failed to refresh home:", error);
    } finally {
      setRefreshing(false);
    }
  }, [setUser, user?.level]);

  const currentHour = new Date().getHours();
  const greeting =
    currentHour < 12
      ? "Good Morning,"
      : currentHour < 18
        ? "Good Afternoon,"
        : "Good Evening,";
  const firstName = user?.name ? user.name.split(" ")[0] : "";

  const renderCard = (cardType: string) => {
    if (cardType === "onboarding") {
      return (
        <OnboardingReminderCard
          answered={answeredCount(startAnswers)}
          total={START_QUESTIONS.length}
          nextQuestionText={nextQuestion(startAnswers)?.heading ?? "Your start is ready"}
          onPress={() => openOnboarding("home_card")}
        />
      );
    }
    if (cardType === "goal" && reach?.oldestWaiting) {
      return (
        <WaitingGoalCard
          key={`goal-${reach.oldestWaiting.id}`}
          goal={reach.oldestWaiting}
          onDone={onGoalDone}
        />
      );
    }
    if (cardType === "mood") {
      return interactionsDone ? (
        <MoodCheckBanner />
      ) : (
        <View style={styles.cardPlaceholder} />
      );
    }
    return null;
  };

  return (
    <FxFront>
      <Page
        tabBarSafe
        contentGap={space.sectionGap}
        hero={
          <View style={styles.hero}>
            <View style={styles.name}>
            <Text variant="h3" color="secondary">
              {greeting}
            </Text>
            {firstName ? (
              <Text variant="screenTitle" color="primary">
                {firstName}
              </Text>
            ) : null}
            </View>
            <NewVideo />
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.text.secondary}
            colors={[colors.action.primary]}
          />
        }
      >
        <IdentityBlock refreshKey={refreshKey} />
        <FriendCards />

        {/* One card. A hard moment has a day, so it goes before a goal that can wait. */}
        {moment && (moment.ask || moment.near) ? (
          <MomentCard home={moment} />
        ) : planDue && reach?.oldestWaiting ? (
          <WaitingGoalCard
            key={`goal-${reach.oldestWaiting.id}`}
            goal={reach.oldestWaiting}
            onDone={onGoalDone}
            standalone
          />
        ) : null}

        {/* ABOVE the carousel and outside it, deliberately. A standing fact
            about what somebody has done should not have to be swiped to, and
            should not sit in a rotation with today's business.

            It costs the shelf nothing, because it renders NOTHING AT ALL until
            there is something true to show — no skeleton and no reserved box.
            Somebody who has never named a goal sees the carousel exactly where
            it was. Anybody else gets one short card of their own words before
            the app starts offering them things, which is the right order. */}
        {rowRepeatsPlanCard(reach, !waitingHidden) ? null : (
          <ReachRow key={`reach-${refreshKey}`} summary={reach} />
        )}

        {/* ── ONE ROW ABOUT PROGRAMS, NOT TWO ───────────────────────────────
            SmartRecommendationCard used to sit here, above the shelf, carrying
            the program somebody was in the middle of. Two stacked rows about
            programs, the taller one on top — so the thing you could buy was
            pushed off the fold by the thing you already own.

            The shelf leads with the active program now, then the ranked offers,
            then the way into the shop. When there is no active program the top
            recommendation leads instead, and when there is nothing to
            recommend the shelf shows its own card. See ForYouCarousel. */}
        <ForYouCarousel key={`foryou-${refreshKey}`} />

        {cards.length > 0 ? (
          <Carousel
            data={cards}
            keyExtractor={(c) => c}
            // Runs the peeking card off the screen edge instead of stopping it
            // a gutter short — a card clipped by page padding reads as a
            // mistake, not as "there's more this way". Collapses itself when
            // there's only one card, which is most days.
            bleedRight={space.screenX}
            renderItem={({ item }) => renderCard(item)}
          />
        ) : null}

      </Page>

      {interactionsDone && <MoodCheckPopup />}
      {/* Renderless. Gated on the same interactionsDone so it can't ask while
          Home is still settling, and it stands down if MoodCheckPopup (or
          anything else) took the moment first. */}
      {interactionsDone && <NotificationPermissionPrompt />}

      {/* the bird is drawn over the page (it lands on the program card, which is drawn after the greeting) */}
      <FxFrontHost />
    </FxFront>
  );
};

export default Home;

const useStyles = makeStyles((c) => ({
  hero: { flexDirection: "row", alignItems: "center", gap: space.iconText },
  name: { flex: 1 },
  cardPlaceholder: {
    height: 260,
    borderRadius: radius.card,
    backgroundColor: c.surface.default,
  },
}));
