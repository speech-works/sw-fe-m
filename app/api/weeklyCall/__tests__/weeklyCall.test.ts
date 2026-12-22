const mockGet = jest.fn();
jest.mock("../../axiosClient", () => ({ __esModule: true, default: { get: (...a: unknown[]) => mockGet(...a) } }));

import { getWeeklyCall } from "..";
import { reviveDatesInObject } from "../../../util/functions/date";

const answer = {
  open: true,
  openUntilDate: "2026-12-29",
  daysDone: 5,
  daysNeeded: 5,
  weekEndsDate: "2026-12-22",
  situation: { practiceId: "p", name: "Order a pizza" },
};

/** The real client passes every answer through reviveDatesInObject first. */
it("keeps its two dates as plain days", async () => {
  mockGet.mockResolvedValue({ data: reviveDatesInObject({ ...answer }) });
  await expect(getWeeklyCall()).resolves.toEqual(answer);
});

it("keeps a missing end date as null", async () => {
  mockGet.mockResolvedValue({ data: reviveDatesInObject({ ...answer, open: false, openUntilDate: null }) });
  await expect(getWeeklyCall()).resolves.toMatchObject({ openUntilDate: null });
});

it.each([undefined, {}, "<html>", { weekEndsDate: "2026-12-22" }])("refuses %j instead of crashing Home", async (data) => {
  mockGet.mockResolvedValue({ data });
  await expect(getWeeklyCall()).rejects.toThrow();
});
