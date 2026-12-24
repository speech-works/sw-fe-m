import React from "react";
// @ts-expect-error: the package ships no types.
import { act, create } from "react-test-renderer";
import { useOnboardingDraftStore } from "../../stores/onboardingDraft";
import { SEND_WAIT_MS, useSendStartAnswers } from "../useSendStartAnswers";

const mockReplay = jest.fn();
jest.mock("../../util/functions/replayOnboardingDraft", () => ({ replayOnboardingDraft: (id: string) => mockReplay(id) }));

const mockFetchUser = jest.fn();
jest.mock("../../stores/user", () => ({ useUserStore: { getState: () => ({ fetchUser: mockFetchUser }) } }));

const draft = () => useOnboardingDraftStore.getState();
type Props = { loggedIn?: boolean; id?: string | null; hydrated?: boolean };

let tree: any;
async function mount(first: Props) {
  let waiting!: boolean;
  const Probe = ({ loggedIn = true, id = "u1", hydrated = true }: Props) => {
    waiting = useSendStartAnswers(loggedIn, id ?? undefined, hydrated);
    return null;
  };
  await act(async () => {
    tree = create(<Probe {...first} />);
  });
  return { waiting: () => waiting, set: (p: Props) => act(async () => tree.update(<Probe {...p} />)) };
}
const pass = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers();
  mockReplay.mockReset().mockReturnValue(new Promise(() => {}));
  mockFetchUser.mockReset();
  draft().clear();
});
afterEach(async () => {
  await act(async () => tree.unmount());
  jest.useRealTimers();
});

it("waits after sign-in until the answers are on the account", async () => {
  let land!: () => void;
  mockReplay.mockReturnValue(new Promise((r) => { land = () => { draft().clear(); r("replayed"); }; }));
  draft().markCompleted();
  const app = await mount({ loggedIn: false });
  expect(app.waiting()).toBe(false);
  expect(mockReplay).not.toHaveBeenCalled();
  await app.set({ loggedIn: true });
  expect(app.waiting()).toBe(true);
  expect(mockReplay).toHaveBeenCalledWith("u1");
  await act(async () => land());
  expect(app.waiting()).toBe(false);
});

it("loads the user itself on a new sign-in, because Home is waiting", async () => {
  draft().markCompleted();
  const app = await mount({ id: null });
  expect(mockFetchUser).toHaveBeenCalledTimes(1);
  expect(mockReplay).not.toHaveBeenCalled();
  await app.set({ id: "u1" });
  expect(mockReplay).toHaveBeenCalledWith("u1");
});

it("never holds up someone without answers to send", async () => {
  const app = await mount({});
  expect(app.waiting()).toBe(false);
  expect(mockReplay).not.toHaveBeenCalled();
});

it("opens the app at once when sending fails", async () => {
  mockReplay.mockResolvedValue("failed");
  draft().markCompleted();
  const app = await mount({});
  expect(app.waiting()).toBe(false);
});

it("opens the app after the longest wait when nothing answers", async () => {
  draft().markCompleted();
  const app = await mount({});
  await pass(SEND_WAIT_MS - 1);
  expect(app.waiting()).toBe(true);
  await pass(1);
  expect(app.waiting()).toBe(false);
});

it("opens the app when the phone's storage never answers", async () => {
  const app = await mount({ hydrated: false });
  expect(app.waiting()).toBe(true);
  await pass(SEND_WAIT_MS);
  expect(app.waiting()).toBe(false);
});

it("waits again when a signed-in person finishes the questions later", async () => {
  const app = await mount({});
  await pass(SEND_WAIT_MS * 3);
  await act(async () => draft().markCompleted());
  expect(app.waiting()).toBe(true);
});
