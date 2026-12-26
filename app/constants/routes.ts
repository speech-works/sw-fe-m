export const ROUTE_NAMES = {
  HOME: "HOME",
  EXPLORE: "EXPLORE",
  COMMUNITY: "COMMUNITY",
  THERAPY: "THERAPY",
  SETTINGS: "SETTINGS",
};

/**
 * The root screen INSIDE each tab that hosts a nested stack.
 *
 * These are deliberately not the tab names above. `getCurrentRoute()` resolves
 * to the deepest active route, so a tab backed by a stack reports its inner
 * root ("Home"), while a tab whose component is a bare screen reports the tab
 * name itself (the Community tab → "COMMUNITY"). The stack navigators import
 * these for their root `<Stack.Screen name>`, so the two cannot drift apart.
 */
export const STACK_ROOT_ROUTE_NAMES = {
  HOME: "Home",
  EXPLORE: "Explore",
  SETTINGS: "Settings",
} as const;
