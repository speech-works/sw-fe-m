import axiosClient from "../axiosClient";

/** The server's answer. It alone decides; the app never guesses from time. */
export type CallOutcome = "given_back" | "used" | "pending";

/** Was this call given back? The server waits up to about 5 s for its own answer. */
export async function getCallOutcome(practiceActivityId: string): Promise<CallOutcome> {
  const { data } = await axiosClient.get(`/practice-activities/${practiceActivityId}/call-outcome`);
  return data?.outcome === "given_back" || data?.outcome === "used" ? data.outcome : "pending";
}
