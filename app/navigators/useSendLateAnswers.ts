import { useEffect } from "react";
import { AppState } from "react-native";
import { useStartAskedStore } from "../stores/startAsked";
import { sendLateAnswers } from "../util/functions/sendLateAnswers";

/** Tries again on every open, for an answer given without internet. */
export function useSendLateAnswers(isLoggedIn: boolean) {
  useEffect(() => {
    if (!isLoggedIn) return;
    const send = () => void sendLateAnswers();
    send();
    const stop = useStartAskedStore.persist.onFinishHydration(send);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") send();
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [isLoggedIn]);
}
