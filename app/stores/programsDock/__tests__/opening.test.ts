import { useProgramsDock } from "..";

/**
 * Which half the shop opens on (founder 2026-11-30): Browse while even one
 * program is left to buy, Yours once they own every one.
 */
describe("programs dock: the half it opens on", () => {
  beforeEach(() => useProgramsDock.setState({ active: false, view: "browse", allOwned: false, onMenu: null }));

  it("opens on Browse while anything is left to buy", () => {
    useProgramsDock.getState().enter(() => undefined);
    expect(useProgramsDock.getState().view).toBe("browse");
  });

  it("opens on Yours once they own every program", () => {
    useProgramsDock.getState().setAllOwned(true);
    useProgramsDock.getState().enter(() => undefined);
    expect(useProgramsDock.getState().view).toBe("yours");
  });

  it("remembers it across a visit: leaving does not forget that they own them all", () => {
    useProgramsDock.getState().setAllOwned(true);
    useProgramsDock.getState().enter(() => undefined);
    useProgramsDock.getState().leave();
    useProgramsDock.getState().enter(() => undefined);
    expect(useProgramsDock.getState().view).toBe("yours");
  });

  it("goes back to Browse as soon as a new program is for sale", () => {
    useProgramsDock.getState().setAllOwned(true);
    useProgramsDock.getState().setAllOwned(false);
    useProgramsDock.getState().enter(() => undefined);
    expect(useProgramsDock.getState().view).toBe("browse");
  });
});
