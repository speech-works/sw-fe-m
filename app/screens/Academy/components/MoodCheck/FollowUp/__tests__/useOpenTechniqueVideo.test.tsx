import React from "react";
// @ts-expect-error: the package ships no types.
import { act, create } from "react-test-renderer";
import { getTutorialByTechnique, resolveTutorialId } from "../../../../../../api/library";
import axiosClient from "../../../../../../api/axiosClient";
import { showErrorBottomSheet } from "../../../../../../util/functions/bottomSheet";
import { useOpenTechniqueVideo } from "../useOpenTechniqueVideo";

jest.mock("../../../../../../api/axiosClient", () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock("../../../../../../util/functions/bottomSheet", () => ({ showErrorBottomSheet: jest.fn() }));
let mockBlur = () => {};
const mockNavigation = {
  navigate: jest.fn(),
  isFocused: jest.fn(),
  addListener: (_: string, fn: () => void) => {
    mockBlur = fn;
    return () => {};
  },
};
jest.mock("@react-navigation/native", () => ({ useNavigation: () => mockNavigation }));

const get = axiosClient.get as jest.Mock;
let open: (techniqueId: string) => Promise<void>;
const Probe = () => {
  open = useOpenTechniqueVideo();
  return null;
};

beforeEach(async () => {
  get.mockReset().mockResolvedValue({ data: { id: "tut-1" } });
  mockNavigation.isFocused.mockReturnValue(true);
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  await act(async () => void create(<Probe />));
});

it("asks for the tutorial, then opens the video", async () => {
  await open("EASY_ONSET");
  expect(get).toHaveBeenCalledWith("/library/techniques/EASY_ONSET/tutorial");
  expect(mockNavigation.navigate).toHaveBeenCalledWith("LibraryVideo", { techniqueId: "EASY_ONSET", tutorialId: "tut-1" });
});

it("opens one video for a double tap, and works again after", async () => {
  await Promise.all([open("EASY_ONSET"), open("EASY_ONSET")]);
  expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
  await open("EASY_ONSET");
  expect(mockNavigation.navigate).toHaveBeenCalledTimes(2);
});

it("says so when it cannot load, and lets them try again", async () => {
  get.mockRejectedValueOnce(new Error("offline"));
  await open("EASY_ONSET");
  expect(showErrorBottomSheet).toHaveBeenCalledTimes(1);
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  await open("EASY_ONSET");
  expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
});

it("never opens a technique without a cut video: LibraryVideo would crash", async () => {
  await open("30000000-0000-4000-8000-000000000999");
  expect(get).not.toHaveBeenCalled();
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  expect(showErrorBottomSheet).toHaveBeenCalledTimes(1);
});

it("stays quiet when they left before the answer came", async () => {
  mockNavigation.isFocused.mockReturnValue(false);
  await open("EASY_ONSET");
  get.mockRejectedValueOnce(new Error("offline"));
  await open("EASY_ONSET");
  expect(mockNavigation.navigate).not.toHaveBeenCalled();
  expect(showErrorBottomSheet).not.toHaveBeenCalled();
});

it("forgets an old tap when they left and came back", async () => {
  let answer = (_: unknown) => {};
  get.mockReturnValueOnce(new Promise((done) => (answer = done)));
  const old = open("EASY_ONSET");
  mockBlur();
  await open("ACCEPTANCE");
  answer({ data: { id: "old" } });
  await old;
  expect(mockNavigation.navigate).toHaveBeenCalledTimes(1);
  expect(mockNavigation.navigate).toHaveBeenCalledWith("LibraryVideo", { techniqueId: "ACCEPTANCE", tutorialId: "tut-1" });
});

it("does not ask the server for a tutorial id it already has", async () => {
  expect(await resolveTutorialId("EASY_ONSET", "known")).toBe("known");
  expect(get).not.toHaveBeenCalled();
  expect((await getTutorialByTechnique("EASY_ONSET")).id).toBe("tut-1");
});
