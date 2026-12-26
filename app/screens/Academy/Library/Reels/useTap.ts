import { useRef } from "react";
import { GestureResponderEvent } from "react-native";

/** A finger that moved further than this was swiping. */
const MOVED = 12;

export const isSwipe = (from: number | null, to: number | undefined) =>
  from !== null && to !== undefined && Math.abs(to - from) > MOVED;

/** The player is swiped up and down, and the phone also reports the end of a swipe as a tap. This keeps real taps only. */
export function useTap(onTap: () => void) {
  const from = useRef<number | null>(null);
  return {
    onPressIn: (e: GestureResponderEvent) => {
      from.current = e.nativeEvent.pageY;
    },
    onPress: (e: GestureResponderEvent) => {
      const swiped = isSwipe(from.current, e.nativeEvent.pageY);
      from.current = null;
      if (!swiped) onTap();
    },
  };
}
