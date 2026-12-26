import { AxiosError } from "axios";
import axiosClient from "../../../api/axiosClient";
import { completePracticeActivity } from "../../../api/practiceActivities";
import { useUnsentPracticesStore } from "../../../stores/unsentPractices";
import { sendUnsentPractices } from "../sendUnsentPractices";

jest.mock("../../../api/axiosClient", () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock("../../../stores/user", () => {
  const state = { fetchUser: jest.fn(), user: null };
  return { useUserStore: { getState: () => state } };
});

const kept = () => useUnsentPracticesStore.getState().unsent;
const post = axiosClient.post as jest.Mock;
const noInternet = () => new AxiosError("Network Error", "ERR_NETWORK");
const refused = (status: number) =>
  new AxiosError("refused", "ERR", undefined, undefined, { status, data: {} } as never);
const finish = (more = {}) => completePracticeActivity({ id: "a1", userId: "u1", ...more });

beforeEach(() => {
  post.mockReset().mockResolvedValue({ data: { id: "a1", status: "COMPLETED" } });
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
  useUnsentPracticesStore.getState().reset();
});

it("finishes a practice without internet, and sends it with what they wrote", async () => {
  post.mockRejectedValueOnce(noInternet());
  const done = await finish({ completionNotes: "my note" });
  expect(done).toMatchObject({ id: "a1", status: "COMPLETED", completedAt: expect.any(Date) });
  const body = { userId: "u1", completionNotes: "my note" };
  expect(kept()).toEqual({ a1: body });

  await sendUnsentPractices();
  expect(post).toHaveBeenLastCalledWith("/practice-activities/a1/complete", body);
  expect(kept()).toEqual({});
});

it("keeps nothing when the server answered", async () => {
  await finish();
  expect(kept()).toEqual({});
  post.mockRejectedValueOnce(refused(400));
  await expect(finish()).rejects.toThrow();
  expect(kept()).toEqual({});
});

it("never keeps a call: the server decides whether it counts", async () => {
  post.mockRejectedValueOnce(noInternet());
  await expect(finish({ needsAnswer: true })).rejects.toThrow();
  expect(kept()).toEqual({});
});

it.each([
  ["no internet", noInternet(), true],
  ["signed out", refused(401), true],
  ["a server problem", refused(503), true],
  ["refused for good", refused(404), false],
])("sending again: %s", async (_name, error, stays) => {
  useUnsentPracticesStore.getState().keep("a1", { userId: "u1" });
  post.mockRejectedValue(error);
  await sendUnsentPractices();
  expect("a1" in kept()).toBe(stays);
});

it("one refused practice does not hold up the next", async () => {
  const { keep } = useUnsentPracticesStore.getState();
  keep("a1", { userId: "u1" });
  keep("a2", { userId: "u1" });
  post.mockRejectedValueOnce(refused(404));
  await sendUnsentPractices();
  expect(post).toHaveBeenCalledTimes(2);
  expect(kept()).toEqual({});
});

it("two opens at once send it one time", async () => {
  useUnsentPracticesStore.getState().keep("a1", { userId: "u1" });
  await Promise.all([sendUnsentPractices(), sendUnsentPractices()]);
  expect(post).toHaveBeenCalledTimes(1);
});
