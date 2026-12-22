import type { OfferItem } from "../../api";
import {
  resolvePriceDisplay,
  type StorePrice,
} from "../../services/priceDisplay";

/**
 * Choosing WHICH product to show, and grouping the shop — the two decisions
 * that touch money, pulled out of the screen so they can be tested.
 *
 * The bug this guards against was real and shipped: the Programs screen did
 *
 *   offers.items.find(i => i.key === "interview_ready") ?? offers.items[0]
 *
 * so marking Interview Ready unavailable for a day would render a DIFFERENT
 * pack under Interview Ready's heading and bullet points, at that other pack's
 * price. Selling the wrong product at the wrong price needed nothing more than
 * a second product existing.
 */

/**
 * The offer for a catalog key, or null. NEVER falls back to another product:
 * showing the wrong thing is worse than showing nothing, because the user
 * cannot tell it happened and the price they see is not the price of what they
 * are reading about.
 */
export function selectOffer(
  items: OfferItem[],
  catalogKey: string,
): OfferItem | null {
  return items.find((i) => i.key === catalogKey) ?? null;
}

export type Shelf = OfferItem["shelf"];

/**
 * NOTE: `groupByShelf` lived here and grouped the shop into cheap-first shelf
 * sections. It was removed when the backend began returning items already
 * RANKED for the user (ShopRankingService) — grouping by price bucket would
 * have re-sorted that ranking away, which is the opposite of the point. Shelf
 * survives as a per-card label, not as the sort order.
 */

/**
 * Whether a product can be opened for a closer look. `packId` is null when the
 * catalog advertises something no pack delivers — a config mistake the backend
 * flags via catalog:verify — and the app must not offer a detail page that
 * cannot load.
 */
export function isOpenable(item: OfferItem): boolean {
  return item.packId !== null && item.packId !== undefined;
}

/**
 * Shelf → the one word the app uses for it.
 *
 * WAS "Full program" / "Deep work" — retired because the pair contradicted
 * itself. "Full" already claims completeness, so a pack priced at double next
 * to it under "Deep work" invited the question "wasn't the first one already
 * the full thing?" "Deep work" also sells the wrong idea: it's productivity
 * jargon for MORE EFFORT, which is backwards for a tier charging more per day
 * (₹71–111 vs ₹62–71 — deep is not better value, so it can't be sold as one).
 *
 * "Standard" / "Premium" is a plain price-tier pairing that claims nothing
 * about completeness, so it can't be contradicted by its own sibling. It
 * carries no information scent on its own — that's fine here because it never
 * has to. Every surface that renders it also renders the ticked
 * inclusion list right below it, and that is where the true reason to pay
 * more actually lives (the practice calls). See `Programs/index.tsx` for that list.
 */
const SHELF_LABEL: Record<Shelf, string> = {
  small: "Focused",
  regular: "Standard",
  deep: "Premium",
};

/**
 * The tier word on a program the backend marks `isNew` (30 days from its
 * launch date). It takes the tier word's place rather than adding a badge, so
 * the eyebrow keeps one shape everywhere: "NEW · 14 DAYS". Home and the shop
 * both read it through `programShelfLabel`, so they cannot disagree.
 */
const NEW_LABEL = "NEW";

/**
 * The bare shelf word, for callers that have a `Shelf` and no `OfferItem` to
 * hand `programShelfLabel` — the filter pills, which label a TIER rather than
 * a product. Reads the same table, so a shelf can never be called one thing on
 * a card and another thing in the control that filters to it.
 */
export function shelfLabel(shelf: Shelf): string {
  return SHELF_LABEL[shelf] || "Program";
}

/**
 * The ALL-CAPS eyebrow every program surface prints above a title. The shop list
 * and the Home carousel share it so one product is described the same way in
 * both places — they drifted apart the moment each screen wrote its own.
 *
 * FACTS OFF THE ITEM ONLY. This fills the eyebrow slot on cards that have no
 * match to claim, so it must never imply one. `|| "Program"` is not dead code:
 * a shelf value the app doesn't know yet would otherwise print "UNDEFINED".
 */
export function programEyebrow(item: OfferItem): string {
  const word = programShelfLabel(item);
  return item.arcDays ? `${word} · ${item.arcDays} DAYS` : word;
}

/**
 * The eyebrow a Home offer slide prints. A slide-level eyebrow ("TRY THIS
 * NEXT", from the shelf) wins over the program's own, NEW included: it says
 * why this slide is here, which matters more on that slide than newness.
 */
export function offerSlideEyebrow(item: OfferItem, eyebrow?: string): string {
  return eyebrow ?? programEyebrow(item);
}

/**
 * Just the shelf word, ALL CAPS, or "NEW" while the program is new.
 *
 * For surfaces that render the shelf and the length as two separate objects
 * rather than as one eyebrow line — Home's top match puts the shelf in a chip at
 * the top and the length beside its CTA at the bottom. Reads the same table as
 * `programEyebrow` so the two can never disagree about what a shelf is called,
 * which is the entire reason that function exists.
 */
export function programShelfLabel(item: OfferItem): string {
  if (item.isNew) return NEW_LABEL;
  return (SHELF_LABEL[item.shelf] || "Program").toUpperCase();
}

/**
 * Why a struck-through price is struck through — "Founder price" / "Launch
 * offer" — or undefined when nothing is actually discounted.
 *
 * THE UNDEFINED IS THE POINT, and it has to agree with the price beside it. It
 * asks `resolvePriceDisplay` — the one function that decides whether a strike
 * happens at all — rather than comparing the backend's INR numbers itself. The
 * two answers used to be able to disagree, because the INR test knows nothing
 * about the buyer's currency:
 *
 *   A buyer in London gets no strike (rule 2 shows no anchor outside INR/USD
 *   rather than converting one), while the INR test still says the pack is
 *   discounted. So "Launch offer" printed under a bare "£5.99", explaining a
 *   reduction that was nowhere on screen.
 *
 * Same for a regional price point that lands the anchor tier at or below the
 * charged tier: the store has said this buyer has no discount, so the note must
 * not claim one.
 *
 * Pass the same `store` and `storeAnchor` the `PriceTag` gets. With neither, it
 * degrades to exactly the old INR comparison, which is the right answer when
 * there is no store data to be had.
 */
export function priceNoteFor(
  item: OfferItem,
  isFounder: boolean,
  store?: StorePrice | null,
  storeAnchor?: StorePrice | null,
): string | undefined {
  const { anchor } = resolvePriceDisplay({
    store,
    anchorStore: storeAnchor,
    inr: item.priceInr,
    usd: item.priceUsd,
    anchorInr: item.anchorPriceInr,
    anchorUsd: item.anchorPriceUsd,
  });
  if (!anchor) return undefined;
  return isFounder ? "Founder price" : "Launch offer";
}

/**
 * What a program says about its practice calls, or null when it has none.
 *
 * The number is the calls in the days, never the credits: a program with one
 * call grants two credits, and "2 practice calls" would promise a call no day
 * has. An older backend sends only the credits, so then the line has no number.
 */
export function practiceCallsLine(
  item: Pick<OfferItem, "creditGrantAmount" | "practiceCallCount">,
): string | null {
  const count = item.practiceCallCount;
  if (count === undefined || count === null) {
    return item.creditGrantAmount > 0 ? "Practice calls included" : null;
  }
  if (count <= 0) return null;
  return count === 1 ? "1 practice call" : `${count} practice calls`;
}

/**
 * The same fact for a whole shelf row's heading. Null unless every program on
 * the row has a call. "With practice calls" is only said when each has several,
 * or when an older backend sends no number.
 */
export function practiceCallsRowNote(
  list: Pick<OfferItem, "creditGrantAmount" | "practiceCallCount">[],
): string | null {
  if (!list.length || !list.every((i) => practiceCallsLine(i) !== null)) {
    return null;
  }
  const single = list.filter((i) => i.practiceCallCount === 1).length;
  if (single === 0) return "With practice calls";
  return single === list.length
    ? "1 practice call in each"
    : "At least 1 practice call in each";
}
