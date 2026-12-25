import axios from "axios";
import axiosClient from "../../api/axiosClient";
import { useUnsentPracticesStore } from "../../stores/unsentPractices";
import { useUserStore } from "../../stores/user";

/** The request never got an answer: no internet, or it was too slow. */
export const gotNoAnswer = (error: unknown): boolean =>
  axios.isAxiosError(error) && !error.response;

let sending = false;

/**
 * Sends the practices that were finished without internet. The server takes the
 * same practice twice without counting it twice. A practice it refuses is
 * dropped, or it would be sent on every open for good.
 */
export async function sendUnsentPractices() {
  if (sending) return;
  const { unsent, drop } = useUnsentPracticesStore.getState();
  const ids = Object.keys(unsent);
  if (ids.length === 0) return;
  sending = true;
  let sent = false;
  try {
    for (const id of ids) {
      try {
        await axiosClient.post(`/practice-activities/${id}/complete`, unsent[id]);
        sent = true;
      } catch (error) {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        if (!status) return; // Still no internet. The next open tries again.
        // Signed out, too many requests or a server problem: keep it.
        if (status === 401 || status === 429 || status >= 500) continue;
        console.warn(`[sendUnsentPractices] ${id} was refused (${status})`);
      }
      drop(id);
    }
  } finally {
    sending = false;
    if (sent) void useUserStore.getState().fetchUser();
  }
}
