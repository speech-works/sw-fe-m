import React from "react";
import { AppState } from "react-native";
// @ts-expect-error: the package ships no types.
import { act, create } from "react-test-renderer";
import { submitOnboardingAnswers } from "../../api/onboarding";
import { useStartAskedStore } from "../../stores/startAsked";
import { sendLateAnswers } from "../../util/functions/sendLateAnswers";
import { useSendLateAnswers } from "../useSendLateAnswers";

jest.mock("../../api/onboarding", () => ({ submitOnboardingAnswers: jest.fn() }));
// Its own test: sendUnsentPractices.test.ts.
jest.mock("../../util/functions/sendUnsentPractices", () => ({ sendUnsentPractices: jest.fn() }));
const submit = submitOnboardingAnswers as jest.Mock;
const asked = () => useStartAskedStore.getState();
const offline = () => submit.mockRejectedValueOnce(new Error("offline"));

let tree: any;
let wake: (s: string) => void;
const Probe = ({ loggedIn }: { loggedIn: boolean }) => {
  useSendLateAnswers(loggedIn);
  return null;
};
const open = (loggedIn = true) => act(async () => void (tree = create(<Probe loggedIn={loggedIn} />)));

beforeEach(() => {
  submit.mockReset().mockResolvedValue({});
  asked().reset();
  tree = null;
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, fn) => {
    wake = fn as typeof wake;
    return { remove: () => (wake = () => {}) } as never;
  });
});
afterEach(() => act(async () => tree?.unmount()));

it("clears an answer once the server has it", async () => {
  asked().keepUnsent("start.voice", "FINE");
  await sendLateAnswers();
  expect(submit).toHaveBeenCalledWith({ answers: { "start.voice": "FINE" } });
  expect(asked().unsent).toEqual({});
});

it("keeps an answer given without internet, and sends it on the next open", async () => {
  offline();
  asked().keepUnsent("start.voice", "TOO_HARD");
  await sendLateAnswers();
  expect(asked().unsent).toEqual({ "start.voice": "TOO_HARD" });
  await open();
  expect(submit).toHaveBeenCalledTimes(2);
  expect(asked().unsent).toEqual({});
});

it("tries again when they come back to the app, and not in between", async () => {
  submit.mockRejectedValue(new Error("offline"));
  asked().keepUnsent("start.moment", "BED");
  await open();
  await act(async () => wake("background"));
  expect(submit).toHaveBeenCalledTimes(1);
  submit.mockResolvedValue({});
  await act(async () => wake("active"));
  expect(asked().unsent).toEqual({});
  await act(async () => wake("active"));
  expect(submit).toHaveBeenCalledTimes(2);
});

it("an answer given while another is on its way is not cleared with it", async () => {
  let land!: () => void;
  submit.mockImplementationOnce(() => new Promise<void>((r) => (land = r)));
  asked().keepUnsent("start.moment", "BED");
  const first = sendLateAnswers();
  asked().keepUnsent("start.voice", "FINE");
  land();
  await first;
  expect(asked().unsent).toEqual({ "start.moment": "BED", "start.voice": "FINE" });
});

it("sends nothing signed out, and signing out forgets the answer", async () => {
  asked().keepUnsent("start.voice", "FINE");
  await open(false);
  expect(submit).not.toHaveBeenCalled();
  asked().reset();
  await act(async () => tree.update(<Probe loggedIn />));
  expect(submit).not.toHaveBeenCalled();
});
