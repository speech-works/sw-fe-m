import { RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { MoodType } from "../../../api/moodCheck/types";
import { FormConfiguration, PackModule } from "../../../api/packs/types";
import { PackContext } from "../../../utils/packActivityNavigation";

export type ExploreStackParamList = {
  // `scrollToJumpIn` scrolls the page to the Jump in practice grid. Passed by
  // DonePractice's "Explore More" and the Home priority card's EXPLORE_JUMP_IN
  // intent (screens/Home/components/IdentityBlock/PriorityCard/intents.ts); the screen
  // already read it, the type just never admitted it.
  Explore: { scrollToJumpIn?: boolean } | undefined;
  DailyPracticeStack: undefined;
  LibraryStack: undefined;
  // `scrollTo` opens the report AT something rather than at the top. Both
  // targets live on the Lifetime tab, so the screen switches tab as well as
  // scrolling. "achievements" comes from Home's Level card. "growth" was used
  // by Home's GrowthSummary, which Reach replaced; the axes card it points at
  // still exists on the report, so the param stays valid.
  ProgressDetail: { scrollTo?: "achievements" | "growth" } | undefined;
  PaymentStack: undefined;
  Programs: undefined;
  ProgramDetail: { catalogKey: string; packId: string | null };
  /**
   * The one question a program asks before day 1. Opened by PackModule when the
   * server says `needsAsk`, and by nothing else: one gate covers every way into
   * a module, rather than a check in each caller.
   */
  /**
   * What they said they would do, and what happened. Replaces the growth
   * summary as the one thing on Home that is about their life rather than
   * about the app.
   */
  Reach: undefined;
  ProgramGoalsAsk: { packId: string };
  /**
   * The report a program will not close without. Reached from the last module's
   * completion, and again from the goal gate if they left before answering.
   */
  ProgramGoalsReport: { packId: string };
  /** The end of a program that asked for no goals, or only its "What next?" from Home's card. */
  ProgramEnding: { packId: string; questionOnly?: boolean };
  PackModule: {
    module?: PackModule;
    packId: string;
    moduleId?: string;
    initialBlockIndex?: number;
  };
  PackForm: {
    configuration: FormConfiguration;
    formId: string;
    packId: string;
    moduleId: string;
    blockId: string;
    titleOverride?: string;
    descriptionOverride?: string;
    hasRecall?: boolean;
    accentKey?: "lime" | "purple" | "success" | "warning" | "danger" | "info";
  };
  Breathing: { guidedActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  Meditation: { guidedActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  Reframe: { guidedActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  /** A program day's Reframe step only. */
  ProgramThought: { practiceActivity?: any; packContext?: PackContext } | undefined;
  RealLifeChallenge:
    | { guidedActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" }
    | undefined;
  SCBriefing:
    | { sc?: any; practiceActivity?: any; packContext?: PackContext }
    | undefined;
  SCChat:
    | { sc?: any; practiceActivityId?: string; packContext?: PackContext }
    | undefined;
  InterviewBriefing:
    | { interview?: any; practiceActivity?: any; packContext?: PackContext }
    | undefined;
  InterviewChat:
    | { interview?: any; practiceActivityId?: string; packContext?: PackContext }
    | undefined;
  PhoneCall: { practiceActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  TongueTwister:
    | { practiceActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" }
    | undefined;
  RoleplayBriefing:
    | {
        id?: string;
        title?: string;
        description?: string;
        roleplay?: any;
        practiceActivity?: any;
        packContext?: PackContext;
      }
    | undefined;
  RoleplayPackBriefing:
    | {
        id?: string;
        title?: string;
        description?: string;
        roleplay?: any;
        practiceActivity?: any;
        packContext?: PackContext;
      }
    | undefined;
  RoleplayChat:
    | {
        id?: string;
        title?: string;
        roleplay?: any;
        selectedRoleName?: string;
        practiceActivity?: any;
        packContext?: PackContext;
      }
    | undefined;
  CVExercise: { practiceActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  Poem: { practiceActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  Story: { practiceActivity?: any; packContext?: any; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  Quote: { practiceActivity?: any; packContext?: PackContext; from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  MoodCheckStack:
    | { screen: "FollowUpStack"; params: { mood: MoodType } }
    | { screen: "CheckIn" };
};

export type ExploreStackNavigationProp<T extends keyof ExploreStackParamList> =
  NativeStackNavigationProp<ExploreStackParamList, T>;

export type ExploreStackRouteProp<T extends keyof ExploreStackParamList> =
  RouteProp<ExploreStackParamList, T>;
