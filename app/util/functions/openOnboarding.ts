import { useEventStore } from "../../stores/events";
import { EVENT_NAMES } from "../../stores/events/constants";
import { track } from "../analytics/postHog";
import { ANALYTICS_EVENTS } from "../analytics/analyticsEvents";

/** The one way to open the start questions from inside the app. */
export function openOnboarding(
  source: "home_card" | "programs" | "discoverability" | "discover",
): void {
  track(ANALYTICS_EVENTS.ONBOARDING_STARTED, { source });
  useEventStore.getState().emit(EVENT_NAMES.START_ONBOARDING);
}
