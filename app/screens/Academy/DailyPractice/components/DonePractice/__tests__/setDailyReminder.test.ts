import { setDailyReminder } from "../setDailyReminder";

const mockAsk = jest.fn();
const mockAdd = jest.fn();
const mockError = jest.fn();
const mockSuccess = jest.fn();
jest.mock("../../../../../../util/functions/notifications", () => ({ requestNotificationPermissionWithFallback: () => mockAsk() }));
jest.mock("../../../../../../stores/reminders", () => ({ useReminderStore: { getState: () => ({ addReminder: mockAdd }) } }));
jest.mock("../../../../../../util/functions/bottomSheet", () => ({
  showErrorBottomSheet: (...a: unknown[]) => mockError(...a),
  showSuccessBottomSheet: (...a: unknown[]) => mockSuccess(...a),
}));

beforeEach(() => jest.resetAllMocks());

it("sets it for every day at the moment they picked", async () => {
  mockAsk.mockResolvedValue("granted");
  await setDailyReminder("HOME");
  expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ time: "18:00", weekDays: [0, 1, 2, 3, 4, 5, 6], active: true }));
  expect(mockSuccess).toHaveBeenCalledTimes(1);
});

it("accepts a no without asking again", async () => {
  mockAsk.mockResolvedValue("denied");
  await setDailyReminder("HOME");
  expect(mockAdd).not.toHaveBeenCalled();
  expect(mockError).not.toHaveBeenCalled();
});

it("shows the way to Settings when the phone blocks notifications", async () => {
  mockAsk.mockResolvedValue("blocked");
  await setDailyReminder("HOME");
  expect(mockAdd).not.toHaveBeenCalled();
  expect(mockError).toHaveBeenCalledWith("Notifications are off", expect.any(String), expect.objectContaining({ label: "Open Settings" }), expect.any(String));
});

it("says so when the reminder could not be saved", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockAsk.mockResolvedValue("granted");
  mockAdd.mockRejectedValue(new Error("offline"));
  await setDailyReminder("BED");
  expect(mockSuccess).not.toHaveBeenCalled();
  expect(mockError).toHaveBeenCalledTimes(1);
});
