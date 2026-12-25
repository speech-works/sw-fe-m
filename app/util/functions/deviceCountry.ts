import * as Localization from "expo-localization";
import { updateMyUser, type User } from "../../api/users";
import { countryOfTimeZone } from "./timeZoneCountry";

const COUNTRY_CODE_RE = /^[A-Za-z]{2}$/;

/** The Region setting, or undefined when the OS gives nothing usable. */
function regionSetting(): string | undefined {
  const region = Localization.getLocales()?.[0]?.regionCode;
  return region && COUNTRY_CODE_RE.test(region) ? region.toUpperCase() : undefined;
}

/**
 * The country the phone is in, as an upper-case ISO 3166-1 alpha-2 code. It
 * picks the helpline and the emergency number, so it never throws.
 *
 * The time zone comes first (founder, 25 Dec 2026). Most Android phones have no
 * Region setting: there the region is the language's, and a phone in India set
 * to "English (United States)" got 988 and 911. The region decides only when
 * the zone names no place.
 */
export function getDeviceCountry(): string | undefined {
  try {
    const here = countryOfTimeZone(Localization.getCalendars()?.[0]?.timeZone);
    if (here) return here;
  } catch {
    // Fall through to the region.
  }
  try {
    return regionSetting();
  } catch {
    return undefined;
  }
}

// The user this session has already synced. Keyed by id so a different
// account signing in on the same device syncs again.
let syncedForUserId: string | null = null;

/**
 * Once per session: store the phone's country as User.countryCode when it
 * differs from what the server has. GET /crisis-resources resolves the
 * helpline from that stored value, and nothing else ever writes it.
 *
 * Returns the code it wrote, or null when it wrote nothing. Never throws; a
 * failed write is retried on the next user fetch.
 */
export async function syncDeviceCountry(
  user: Pick<User, "id" | "countryCode"> | null | undefined,
): Promise<string | null> {
  if (!user?.id || syncedForUserId === user.id) return null;
  syncedForUserId = user.id;

  const country = getDeviceCountry();
  if (!country || country === user.countryCode?.toUpperCase()) return null;

  try {
    await updateMyUser({ countryCode: country });
    return country;
  } catch {
    syncedForUserId = null;
    return null;
  }
}

/** Sign-out, and tests. */
export function resetDeviceCountrySync(): void {
  syncedForUserId = null;
}
