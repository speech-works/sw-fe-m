// app/services/openCheckout.ts
//
// The program checkouts this phone started and has not seen end, kept on disk.
//
// Why on disk: the backend tells the app nothing about an open checkout until
// Buy is tapped (the 409 CHECKOUT_IN_PROGRESS). A purchase killed mid-way
// (app force-closed 1.5 s after Buy, Android, 8 Nov 2026) came back to a live
// Buy button for a minute before the grant landed. With this record the
// program page opens on "Checking your payment…" instead.
//
// Holds NO entitlement. Whether a program is owned is only ever the server's
// answer. Every read is tolerant: anything unreadable is "no record", which is
// what the app did before this file existed. Wiped on sign-out with the other
// user-scoped keys (ASYNC_KEYS_NAME), and each record carries its user id.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ASYNC_KEYS_NAME } from "../constants/asyncStorageKeys";
import {
  OPEN_CHECKOUT_MAX_AGE_MS,
  checkoutOpenKind,
  clearProgramPending,
  markJustOwned,
  notifyCheckoutsChanged,
  pendingProgramKeys,
  programPending,
  type CheckoutOpenKind,
  type OpenCheckout,
} from "./purchaseSettlement";

const KEY = ASYNC_KEYS_NAME.SW_OPEN_CHECKOUTS;

type Records = Record<string, OpenCheckout>;

function isRecord(v: unknown): v is OpenCheckout {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<OpenCheckout>;
  return (
    typeof r.userId === "string" &&
    typeof r.catalogKey === "string" &&
    typeof r.productId === "string" &&
    typeof r.startedAt === "number" &&
    typeof r.holdEndsAt === "number" &&
    (r.intentId === null || typeof r.intentId === "string") &&
    typeof r.noCharge === "boolean"
  );
}

/** Parse what is on disk. Unreadable or stale entries are left out. */
export function parseOpenCheckouts(raw: string | null, now: number): Records {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const out: Records = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (!isRecord(v)) continue;
      if (now - v.startedAt > OPEN_CHECKOUT_MAX_AGE_MS) continue;
      out[k] = { ...v, charge: v.charge ?? null };
    }
    return out;
  } catch {
    return {};
  }
}

async function readAll(): Promise<Records> {
  try {
    return parseOpenCheckouts(await AsyncStorage.getItem(KEY), Date.now());
  } catch (error) {
    console.warn("[openCheckout] read failed:", error);
    return {};
  }
}

/** True when the write reached storage. */
async function writeAll(records: Records): Promise<boolean> {
  let ok = true;
  try {
    if (Object.keys(records).length === 0) await AsyncStorage.removeItem(KEY);
    else await AsyncStorage.setItem(KEY, JSON.stringify(records));
  } catch (error) {
    console.warn("[openCheckout] write failed:", error);
    ok = false;
  }
  // Home and the Programs shelf read the open checkouts again (P5).
  notifyCheckoutsChanged();
  return ok;
}

/** The open checkout for this user and program, or null. */
export async function loadOpenCheckout(
  userId: string | null | undefined,
  catalogKey: string,
): Promise<OpenCheckout | null> {
  if (!userId) return null;
  const record = (await readAll())[catalogKey];
  return record && record.userId === userId ? record : null;
}

/** Every open checkout of this user, for any program. */
export async function loadAllOpenCheckouts(
  userId: string | null | undefined,
): Promise<OpenCheckout[]> {
  if (!userId) return [];
  return Object.values(await readAll()).filter((r) => r.userId === userId);
}

export async function saveOpenCheckout(checkout: OpenCheckout): Promise<void> {
  const all = await readAll();
  all[checkout.catalogKey] = checkout;
  await writeAll(all);
}

/** Merge fields into an existing record. No record, nothing written. */
export async function updateOpenCheckout(
  catalogKey: string,
  patch: Partial<Pick<OpenCheckout, "noCharge" | "charge">>,
): Promise<void> {
  const all = await readAll();
  const current = all[catalogKey];
  if (!current) return;
  all[catalogKey] = { ...current, ...patch };
  await writeAll(all);
}

/**
 * Drop the record for this program. True when it is gone from storage; false
 * when storage could not be read or written, so the record may still be there.
 */
export async function clearOpenCheckout(catalogKey: string): Promise<boolean> {
  let all: Records;
  try {
    all = parseOpenCheckouts(await AsyncStorage.getItem(KEY), Date.now());
  } catch (error) {
    console.warn("[openCheckout] read failed:", error);
    return false;
  }
  if (!(catalogKey in all)) return true;
  delete all[catalogKey];
  return writeAll(all);
}

/**
 * P5: every program of this user with an open payment, and what kind. The one
 * reader for Home, the Programs shelf and anything else that picks an offer,
 * a buy line or a program card: the records on this phone plus this
 * session's pending latch, through checkoutOpenKind.
 *
 * Signing out wipes the records (ASYNC_KEYS_NAME), so a payment still open
 * then is forgotten here. A server field ("payment open" per offer) is planned
 * for that.
 */
export async function loadOpenCheckoutKinds(
  userId: string | null | undefined,
): Promise<Record<string, CheckoutOpenKind>> {
  const records = await loadAllOpenCheckouts(userId);
  const keys = new Set<string>([
    ...records.map((r) => r.catalogKey),
    ...pendingProgramKeys(),
  ]);
  const out: Record<string, CheckoutOpenKind> = {};
  for (const key of keys) {
    const kind = checkoutOpenKind(key, records, programPending(key));
    if (kind) out[key] = kind;
  }
  return out;
}

/**
 * The server now says these programs are owned. Any open payment for one of
 * them went through: clear its record and latch, and mark it just owned so
 * Home can say "<program> is yours." Ownership is only ever the server's
 * answer; this only tidies what the phone was holding.
 */
export async function settleOwnedCheckouts(
  userId: string | null | undefined,
  owned: readonly { key: string; owned: boolean }[],
): Promise<string[]> {
  const open = await loadOpenCheckoutKinds(userId);
  const settled: string[] = [];
  for (const item of owned) {
    if (!item.owned || !open[item.key]) continue;
    settled.push(item.key);
    clearProgramPending(item.key);
    await clearOpenCheckout(item.key);
    markJustOwned(item.key);
  }
  return settled;
}
