/**
 * P5 on the Home shelf (founder, 2026-12-20): a program with an open payment
 * shows no buy line, and once that payment goes through the shelf leads with
 * "<program> is yours. Day 1: <title>." [Start day 1].
 */
import {
  buildShelf,
  dayOneOf,
  withCheckouts,
  type BoughtProgram,
  type ShelfInput,
  type ShelfView,
} from "../forYouShelf";
import type { OfferItem, Offers } from "../../../api/users";
import type { PackBrochureModule } from "../../../api/packs/types";
import type { ActiveProgram } from "../../../components/Dashboard/useActiveProgram";

const offer = (key: string, extra: Partial<OfferItem> = {}): OfferItem =>
  ({
    key,
    title: key,
    shelf: "regular",
    tierProductId: "sw.tier.999",
    priceInr: 999,
    priceUsd: 12,
    anchorPriceInr: 1999,
    anchorPriceUsd: 24,
    anchorTierProductId: null,
    owned: false,
    packId: `pack-${key}`,
    match: { level: "top", reason: "You said calls are hardest." },
    ...extra,
  }) as OfferItem;

const offers = (items: OfferItem[], extra: Partial<Offers> = {}): Offers =>
  ({ signalLevel: "intent", items, ...extra }) as Offers;

const program = (catalogKey: string): ActiveProgram => ({
  packId: `pack-${catalogKey}`,
  title: catalogKey,
  description: null,
  isRefresher: false,
  icon: null,
  catalogKey,
  coverImage: null,
  nextModule: { id: "m1", orderIndex: 1, title: "Day 1" },
  moduleOrder: 1,
  totalModules: 7,
  percentComplete: 0,
  dayStarted: false,
  packStarted: false,
  nextModuleLocked: false,
  nextModuleDay: 1,
  currentDay: 1,
  nextDayOpensAt: null,
});

const settled = { loading: false, program: null, allComplete: false };
const build = (partial: Partial<ShelfInput>): ShelfView =>
  buildShelf({ offers: null, offersLoading: false, active: settled, ...partial });

const slides = (v: ShelfView) =>
  v.kind === "carousel"
    ? v.slides.map((s) =>
        s.kind === "offer"
          ? `offer:${s.item.key}${s.checkout ? `:${s.checkout}` : ""}`
          : s.kind === "bought"
            ? `bought:${s.program.item.key}`
            : s.kind === "inProgress"
              ? `inProgress:${s.program.catalogKey}`
              : s.kind,
      )
    : v.kind;

const bought = (key: string): BoughtProgram => ({
  item: offer(key, { owned: true }),
  dayOne: { moduleId: `${key}-d1`, title: "Notice the fear" },
});

describe("an offer whose payment is open", () => {
  it("keeps its slide, marked, so it draws the wait and no price", () => {
    const view = build({ offers: offers([offer("panic"), offer("dating")]) });
    expect(slides(withCheckouts(view, { open: { panic: "pending" }, bought: [] }))).toEqual([
      "offer:panic:pending",
      "offer:dating",
    ]);
  });

  it("other account is marked as such", () => {
    const view = build({ offers: offers([offer("panic")]) });
    expect(slides(withCheckouts(view, { open: { panic: "other_account" }, bought: [] }))).toEqual([
      "offer:panic:other_account",
    ]);
  });

  it("nothing open, nothing bought: the shelf is untouched", () => {
    const view = build({ offers: offers([offer("panic")]) });
    expect(withCheckouts(view, { open: {}, bought: [] })).toEqual(view);
  });
});

describe("a program whose payment just went through", () => {
  it("leads the shelf", () => {
    const view = build({ offers: offers([offer("panic", { owned: true }), offer("dating")]) });
    expect(slides(withCheckouts(view, { open: {}, bought: [bought("panic")] }))).toEqual([
      "bought:panic",
      "offer:dating",
    ]);
  });

  it("takes the place of its own in-progress slide, never both", () => {
    const view = build({
      offers: offers([offer("panic", { owned: true }), offer("dating")]),
      active: { loading: false, program: program("panic"), allComplete: false },
    });
    expect(slides(view)).toEqual(["inProgress:panic", "offer:dating"]);
    expect(slides(withCheckouts(view, { open: {}, bought: [bought("panic")] }))).toEqual([
      "bought:panic",
      "offer:dating",
    ]);
  });

  it("turns a single card (they now own everything) into the bought card", () => {
    const view = build({ offers: offers([offer("panic", { owned: true })]) });
    expect(view.kind).toBe("ownerPick");
    const out = withCheckouts(view, { open: {}, bought: [bought("panic")] });
    expect(slides(out)).toEqual(["bought:panic"]);
    // The analytics series keeps its own variant.
    expect(out.kind === "carousel" && out.variant).toBe("owner_pick");
  });

  it("never in crisis, and never over the skeleton", () => {
    const crisis = build({
      offers: offers([offer("panic", { owned: true })], {
        crisisSupport: { countryCode: "GB", helplineName: "Samaritans", phone: "116123", description: "" },
      } as Partial<Offers>),
    });
    expect(withCheckouts(crisis, { open: {}, bought: [bought("panic")] })).toEqual(crisis);
    const skeleton = build({ offers: null, offersLoading: true });
    expect(withCheckouts(skeleton, { open: {}, bought: [bought("panic")] })).toEqual(skeleton);
  });
});

describe("dayOneOf: the real day 1", () => {
  const m = (id: string, dayIndex: number | null, orderIndex: number, title: string) =>
    ({ id, dayIndex, orderIndex, title, isMandatory: true, estimatedDurationMin: null }) as PackBrochureModule;

  it("the lowest day, without its 'Day 1:' prefix", () => {
    expect(
      dayOneOf([m("b", 2, 2, "Day 2: Speak up"), m("a", 1, 1, "Day 1: Notice the fear")]),
    ).toEqual({ moduleId: "a", title: "Notice the fear" });
  });

  it("the first by order when the program has no days", () => {
    expect(dayOneOf([m("b", null, 2, "Second"), m("a", null, 1, "First")])).toEqual({
      moduleId: "a",
      title: "First",
    });
  });

  it("nothing to name: null", () => {
    expect(dayOneOf([])).toBeNull();
    expect(dayOneOf(undefined)).toBeNull();
  });
});
