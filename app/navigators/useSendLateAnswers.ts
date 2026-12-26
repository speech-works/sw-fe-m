import { useEffect } from "react";
import { AppState } from "react-native";
import { useStartAskedStore } from "../stores/startAsked";
import { useUnsentPracticesStore } from "../stores/unsentPractices";
import { sendLateAnswers } from "../util/functions/sendLateAnswers";
import { sendUnsentPractices } from "../util/functions/sendUnsentPractices";

/** Tries again on every open, for answers and practices finished without internet. */
export function useSendLateAnswers(isLoggedIn: boolean) {
  useEffect(() => {
    if (!isLoggedIn) return;
    const send = () => {
      void sendLateAnswers();
      void sendUnsentPractices();
    };
    send();
    const stops = [useStartAskedStore, useUnsentPracticesStore].map((s) => s.persist.onFinishHydration(send));
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") send();
    });
    return () => {
      stops.forEach((stop) => stop());
      sub.remove();
    };
  }, [isLoggedIn]);
}
