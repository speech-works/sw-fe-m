import { Linking } from "react-native";
import type { Moment } from "../../../../../constants/startQuestions";
import { MOMENTS } from "../../../../../constants/startQuestions";
import { useReminderStore } from "../../../../../stores/reminders";
import { showErrorBottomSheet, showSuccessBottomSheet } from "../../../../../util/functions/bottomSheet";
import { requestNotificationPermissionWithFallback } from "../../../../../util/functions/notifications";

const pad = (n: number) => String(n).padStart(2, "0");

/** "08:00" the way this phone writes a time. */
export function phoneTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const at = new Date();
  at.setHours(h, m, 0, 0);
  return at.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** The reminder for the moment they picked, every day, with the phone's own permission question first. */
export async function setDailyReminder(moment: Moment): Promise<void> {
  const time = MOMENTS.find((m) => m.key === moment)!.time;
  const permission = await requestNotificationPermissionWithFallback();
  // They have just said no. That is an answer, not an error.
  if (permission === "denied") return;
  if (permission === "blocked") {
    showErrorBottomSheet(
      "Notifications are off",
      `Turn them on, then set a reminder for ${phoneTime(time)}.`,
      { label: "Open Settings", onPress: () => void Linking.openSettings() },
      "I'll do it later",
    );
    return;
  }
  const today = new Date();
  try {
    await useReminderStore.getState().addReminder({
      title: "Time for today's practice",
      category: "DAILY_PRACTICE",
      type: "ROUTINE",
      date: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`,
      time,
      weekDays: [0, 1, 2, 3, 4, 5, 6],
      active: true,
    });
    showSuccessBottomSheet("Reminder set", `Every day at ${phoneTime(time)}. You can change it in Settings.`);
  } catch (error) {
    console.error("Failed to set the daily reminder:", error);
    showErrorBottomSheet("The reminder was not set", "Please try again with the Set reminder button.");
  }
}
