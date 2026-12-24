import { getUserOnboardingAnswers, submitOnboardingAnswers } from "../../../api/onboarding";
import { getMyUser } from "../../../api/users";
import { useOnboardingDraftStore } from "../../../stores/onboardingDraft";
import { useUserStore } from "../../../stores/user";
import { replayOnboardingDraft } from "../replayOnboardingDraft";

jest.mock("../../../api/onboarding", () => ({ getUserOnboardingAnswers: jest.fn(), submitOnboardingAnswers: jest.fn() }));
jest.mock("../../../api/users", () => ({ getMyUser: jest.fn() }));
jest.mock("../../../stores/user", () => {
  const state = { user: null as { id: string } | null, setUser: jest.fn() };
  return { useUserStore: { getState: () => state } };
});

const ANSWERS = { "start.where": ["CALLS"], "start.soon": "NOTHING", "start.hardest": "FEAR" };
const read = getUserOnboardingAnswers as jest.Mock;
const submit = submitOnboardingAnswers as jest.Mock;
const me = getMyUser as jest.Mock;
const user = useUserStore.getState() as unknown as { user: { id: string } | null; setUser: jest.Mock };
const kept = () => useOnboardingDraftStore.getState().completedAt !== null;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  user.user = { id: "u1" };
  read.mockResolvedValue([]);
  submit.mockResolvedValue({});
  me.mockResolvedValue({ id: "u1", hasCompletedOnboarding: true });
  useOnboardingDraftStore.getState().clear();
  for (const [k, v] of Object.entries(ANSWERS)) useOnboardingDraftStore.getState().setAnswer(k, v);
  useOnboardingDraftStore.getState().markCompleted();
});

it("sends them once, updates the user first, then clears the phone", async () => {
  user.setUser.mockImplementationOnce(() => expect(kept()).toBe(true));
  await expect(Promise.all([replayOnboardingDraft("u1"), replayOnboardingDraft("u1")])).resolves.toEqual(["replayed", "replayed"]);
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit).toHaveBeenCalledWith({ answers: ANSWERS });
  expect(user.setUser).toHaveBeenCalledTimes(1);
  expect(kept()).toBe(false);
});

it("sends nothing before they press Save and start", async () => {
  useOnboardingDraftStore.getState().setAnswer("start.hardest", "STUCK");
  await expect(replayOnboardingDraft("u1")).resolves.toBe("nothing-to-do");
  expect(read).not.toHaveBeenCalled();
});

it("never overwrites an account that already has start answers", async () => {
  read.mockResolvedValue([{ answers: { "start.where": ["WORK"] } }]);
  await expect(replayOnboardingDraft("u1")).resolves.toBe("nothing-to-do");
  expect(submit).not.toHaveBeenCalled();
  expect(kept()).toBe(false);
});

it("fills an account that only has the older questionnaire, or a later answer", async () => {
  read.mockResolvedValue([{ answers: { "goal.primary": "FEEL_CALMER", "start.moment": "BED" } }]);
  await expect(replayOnboardingDraft("u1")).resolves.toBe("replayed");
});

it.each([
  ["reading", () => read.mockRejectedValueOnce(new Error("offline"))],
  ["sending", () => submit.mockRejectedValueOnce(new Error("offline"))],
  ["refreshing", () => me.mockRejectedValueOnce(new Error("offline"))],
])("keeps the answers when %s fails, and the next try works", async (_, fail) => {
  fail();
  await expect(replayOnboardingDraft("u1")).resolves.toBe("failed");
  expect(kept()).toBe(true);
  await replayOnboardingDraft("u1");
  expect(kept()).toBe(false);
});

it("someone who logged out meanwhile gets nothing written", async () => {
  me.mockImplementationOnce(async () => {
    user.user = null;
    return { id: "u1" };
  });
  await expect(replayOnboardingDraft("u1")).resolves.toBe("failed");
  expect(user.setUser).not.toHaveBeenCalled();
});

it("keeps answers they changed while the older ones were on their way", async () => {
  submit.mockImplementationOnce(async () => useOnboardingDraftStore.getState().setAnswer("start.hardest", "STUCK"));
  await expect(replayOnboardingDraft("u1")).resolves.toBe("replayed");
  expect(submit).toHaveBeenCalledWith({ answers: ANSWERS });
  expect(useOnboardingDraftStore.getState().answers).toEqual({ ...ANSWERS, "start.hardest": "STUCK" });
});

it("a second account does not wait for the first one's send", async () => {
  let fail: (e: Error) => void = () => {};
  read.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)));
  const first = replayOnboardingDraft("u1");
  user.user = { id: "u2" };
  await expect(replayOnboardingDraft("u2")).resolves.toBe("replayed");
  fail(new Error("offline"));
  await expect(first).resolves.toBe("failed");
});
