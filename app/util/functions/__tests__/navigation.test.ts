import { CommonActions, StackRouter } from "@react-navigation/routers";
import { goHome, navigationRef, openTab } from "../navigation";

/**
 * Practices opened from the mood check sit above the tabs. Going Home must go
 * back to the tabs that are there, or the practice stays open under a copy.
 */
describe("going to a tab", () => {
  const sent = jest.spyOn(navigationRef, "navigate").mockImplementation(() => undefined);
  const dispatch = jest.spyOn(navigationRef, "dispatch").mockImplementation(() => undefined);
  const rootState = jest.spyOn(navigationRef, "getRootState");
  /** The Explore tab in front, with this page open in it (0: the tab's own page). */
  const explore = (index: number, first = "Explore") =>
    ({
      index: 0,
      routes: [
        { name: "Root", state: { key: "tabs", index: 1, routes: [{ name: "HOME" }, { name: "EXPLORE", state: { key: "explore", index, routes: [{ name: first }] } }] } },
      ],
    }) as any;
  beforeEach(() => {
    sent.mockClear();
    dispatch.mockClear();
    jest.spyOn(navigationRef, "isReady").mockReturnValue(true);
    rootState.mockReturnValue(undefined as any);
  });

  it("closes what is above the tabs", () => {
    const router = StackRouter({});
    const options = {
      routeNames: ["Root", "ExploreStack"],
      routeParamList: {},
      routeGetIdList: {},
    };
    const above = router.getRehydratedState(
      { index: 1, routes: [{ name: "Root" }, { name: "ExploreStack" }] },
      options,
    );

    goHome();
    const [name, params, opts] = sent.mock.calls[0] as unknown as [string, object, object];
    const after = router.getStateForAction(above, CommonActions.navigate(name, params, opts), options);

    expect(after?.routes).toEqual([
      { ...above.routes[0], params: { screen: "HOME" }, path: undefined },
    ]);
  });

  it("passes on where to go inside the tab", () => {
    openTab("SETTINGS", { screen: "FearedSounds" });
    expect(sent).toHaveBeenCalledWith(
      "Root",
      { screen: "SETTINGS", params: { screen: "FearedSounds" } },
      { pop: true },
    );
  });

  it("closes a practice that is open inside the Explore tab", () => {
    rootState.mockReturnValueOnce(explore(2)).mockReturnValueOnce(explore(0));
    goHome();
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "POP_TO_TOP", target: "explore" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "JUMP_TO", payload: { name: "HOME", params: undefined }, target: "tabs" });
  });

  it("closes a page that is the tab's first one", () => {
    rootState.mockReturnValueOnce(explore(0, "MoodCheckStack")).mockReturnValueOnce(explore(0));
    goHome();
    expect(dispatch).toHaveBeenCalledWith(expect.objectContaining({ type: "RESET", target: "explore" }));
    // Not through the params: that wish is lost while Explore draws for the first time.
    expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: "JUMP_TO", target: "tabs" }));
    expect(sent).not.toHaveBeenCalled();
  });

  it("sends the whole state of the tab, so the read after it is right", () => {
    const router = StackRouter({});
    const options = { routeNames: ["Explore", "MoodCheckStack"], routeParamList: {}, routeGetIdList: {} };
    const before = router.getRehydratedState({ index: 0, routes: [{ name: "MoodCheckStack" }] }, options);
    const inTab = (state: object) =>
      ({ index: 0, routes: [{ name: "Root", state: { index: 0, routes: [{ name: "EXPLORE", state }] } }] }) as any;
    rootState.mockReturnValueOnce(inTab(before)).mockReturnValueOnce(explore(0));
    goHome();
    const after = router.getStateForAction(before, dispatch.mock.calls[0][0] as any, options);
    expect(after).toMatchObject({ stale: false, index: 0, routes: [{ name: "Explore", key: expect.any(String) }] });
  });

  it("stays when that practice asks to be saved first", () => {
    rootState.mockReturnValue(explore(2));
    goHome();
    expect(sent).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledTimes(1);
  });
});
