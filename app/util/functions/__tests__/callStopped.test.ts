import { stoppedCall } from "../callStopped";

describe("a call that stopped", () => {
  it("offers another try only when the call is still theirs", () => {
    expect(stoppedCall("given_back")).toMatchObject({ body: "Your call is still here.", canTryAgain: true });
    for (const o of ["used", "pending", "checking"] as const) expect(stoppedCall(o).canTryAgain).toBe(false);
  });
  it("never says a call is used or given back before the server does", () => {
    for (const o of ["pending", "checking"] as const) expect(stoppedCall(o).body).not.toMatch(/used|still here/);
  });
});
