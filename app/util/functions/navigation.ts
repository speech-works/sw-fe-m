import { CommonActions, createNavigationContainerRef, StackActions, TabActions } from "@react-navigation/native";

export const navigationRef = createNavigationContainerRef<any>();

/**
 * "Root" holds the tabs. Practices opened from the mood check or a program sit
 * ABOVE it, and React Navigation 7 answers a plain `navigate("Root")` there by
 * pushing a second copy of the tabs on top: the practice stayed open under it
 * and its "Save this practice?" question was never asked (24 Dec 2026). `pop`
 * goes back to the tabs that are already there and closes what is above them.
 */
export function navigate(name: string, params?: any) {
  if (!navigationRef.isReady()) return;
  if (name === "Root") navigationRef.navigate(name, params, { pop: true });
  else navigationRef.navigate(name, params);
}

/** A screen in one of the tabs, from anywhere. */
export const openTab = (screen: string, params?: object) =>
  navigate("Root", params ? { screen, params } : { screen });

/** The pages open in the Explore tab, when that tab is what the user sees. */
function pagesInExploreTab() {
  const root = navigationRef.getRootState();
  const top = root?.routes[root.index];
  if (top?.name !== "Root" || !top.state) return null;
  const tabs = top.state;
  const tab = tabs.routes[tabs.index ?? 0];
  const stack = tab?.name === "EXPLORE" ? tab.state : undefined;
  // Home can open a page there before the tab was ever used: then it is the first one.
  return stack && (stack.index || stack.routes[0]?.name !== "Explore") ? { stack, tabs } : null;
}

/**
 * Home, with the page you came from closed. A practice can also sit inside the
 * Explore tab; changing tabs alone would leave it open there. A page may refuse
 * to close ("Save this practice?"), and then nothing moves.
 */
export function goHome() {
  if (!navigationRef.isReady()) return;
  const open = pagesInExploreTab();
  if (open?.stack.key) {
    const { stack, tabs } = open;
    const close =
      stack.routes[0]?.name === "Explore"
        ? StackActions.popToTop()
        : // The whole state, not part of it: a part is not filled in yet when it is read back below.
          CommonActions.reset({ ...stack, index: 0, routes: [{ name: "Explore" }] } as Parameters<typeof CommonActions.reset>[0]);
    navigationRef.dispatch({ ...close, target: stack.key });
    if (pagesInExploreTab()) return;
    // Straight to the tab. `openTab` only leaves a wish in the params, and that is
    // lost while Explore draws for the first time: Back ended on Explore.
    navigationRef.dispatch({ ...TabActions.jumpTo("HOME"), target: tabs.key });
    return;
  }
  openTab("HOME");
}
