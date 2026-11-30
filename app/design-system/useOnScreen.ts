/**
 * Is this component on the screen the person is looking at? True while the navigator screen that holds it is the
 * focused one (a tab in front, the top of a stack) and the app is not in the background. Outside a navigator it only
 * follows the app.
 *
 * Endless animations (a breathing face, a shimmer, an idle) run only while this is true (founder 2026-11-30: "do not
 * animate unless the animation is visible"). Tab screens and the screens under the top of a stack stay mounted, so
 * without this their loops kept running unseen: UI-thread work, redraws and memory for nothing.
 *
 *   const onScreen = useOnScreen();
 *   useEffect(() => {
 *     if (!onScreen || reduced) { cancelAnimation(t); return; }
 *     t.value = withRepeat(withTiming(1, { duration: 1200 }), -1, true);
 *     return () => cancelAnimation(t);
 *   }, [onScreen, reduced, t]);
 *
 * A sheet (a native Modal) belongs to the screen that opened it, so it counts as on screen with it.
 */
import { NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useState } from "react";
import { AppState } from "react-native";

export function useOnScreen(): boolean {
  const nav = useContext(NavigationContext);
  const [focused, setFocused] = useState<boolean>(() => nav?.isFocused() ?? true);
  useEffect(() => {
    if (!nav) { setFocused(true); return; }
    setFocused(nav.isFocused());
    const offFocus = nav.addListener("focus", () => setFocused(true));
    const offBlur = nav.addListener("blur", () => setFocused(false));
    return () => { offFocus(); offBlur(); };
  }, [nav]);
  const [inFront, setInFront] = useState<boolean>(() => AppState.currentState !== "background");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setInFront(s !== "background"));
    return () => sub.remove();
  }, []);
  return focused && inFront;
}
