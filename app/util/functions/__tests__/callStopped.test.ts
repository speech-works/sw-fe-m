import { afterOurFailure, callWorked, endMessage, stoppedCall } from "../callStopped";

describe("a call that stopped", () => {
  it("offers another try only when the call is still theirs", () => {
    expect(stoppedCall("given_back")).toMatchObject({ body: "Your call is still here.", canTryAgain: true });
    for (const o of ["used", "pending", "checking"] as const) expect(stoppedCall(o).canTryAgain).toBe(false);
  });
  it("never says a call is used or given back before the server does", () => {
    for (const o of ["pending", "checking"] as const) expect(stoppedCall(o).body).not.toMatch(/used|still here/);
  });
});

describe("our side fails more than once", () => {
  beforeEach(callWorked);
  it("says calls are not working from the second failure in a row", () => {
    expect([1, 2, 3].map(() => afterOurFailure("given_back"))).toEqual(["given_back", "calls_down", "calls_down"]);
    expect(stoppedCall("calls_down")).toMatchObject({ canTryAgain: true, practiseFirst: true });
  });
  it("starts over after a call that worked", () => {
    afterOurFailure("given_back");
    callWorked();
    expect(afterOurFailure("given_back")).toBe("given_back");
  });
  it("never says the call is saved before the server does", () => {
    afterOurFailure("given_back");
    expect(afterOurFailure("pending")).toBe("pending");
    expect(afterOurFailure("used")).toBe("used");
  });
});

describe("which message the box shows", () => {
  const none = { reason: null, stopped: null };
  const dropped = { reason: "dropped", stopped: null };
  it("a dropped call that is finished and given back no longer says dropped", () => {
    const back = endMessage(endMessage(none, dropped), { reason: null, stopped: "given_back" });
    expect(back).toEqual({ reason: null, stopped: "given_back" });
    expect(endMessage(back, none)).toEqual(back);
  });
  it("keeps its words while it fades out", () => {
    expect(endMessage(dropped, none)).toEqual(dropped);
  });
  it("a new dropped call does not keep the last call's answer", () => {
    expect(endMessage({ reason: null, stopped: "given_back" }, dropped)).toEqual(dropped);
  });
});
