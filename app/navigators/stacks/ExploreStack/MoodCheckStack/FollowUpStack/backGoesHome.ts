import { EventArg, NavigationAction } from "@react-navigation/native";
import { goHome } from "../../../../../util/functions/navigation";

/**
 * A Library video opened from the mood check ends the mood check: its back
 * button leads Home, not back to the suggestions. The video itself only calls
 * `goBack()`, the same everywhere, so that one action is turned here. `goHome`
 * closes these pages with other actions, and those pass.
 */
export const backGoesHome = {
  beforeRemove: (
    e: EventArg<"beforeRemove", true, { action: NavigationAction }>,
  ) => {
    if (e.data.action.type !== "GO_BACK") return;
    e.preventDefault();
    goHome();
  },
};
