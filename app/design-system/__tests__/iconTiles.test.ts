import { readFileSync } from "fs";
import { join } from "path";
import type { IconName } from "../components/Icon";
import { iconTileFor } from "../iconTiles";
import { icons } from "../icons";

/** Rows that stand under each other, read from the screens, so a new row is checked too. */
const SCREENS: Record<string, [file: string, from: string, to?: string]> = {
  Settings: ["screens/Settings/index.tsx", "const "],
  Privacy: ["screens/Settings/pages/Privacy.tsx", "return ("],
  Preferences: ["screens/Settings/pages/Preferences.tsx", "return ("],
  Support: ["screens/Settings/pages/Support/index.tsx", "return ("],
  "Contact support": ["screens/Settings/pages/Support/ContactSupport.tsx", "return ("],
  "Reminder types": ["screens/Settings/pages/Reminders.tsx", "const CATEGORY_META", "};"],
  "Support groups": ["screens/Resources/index.tsx", "const SUPPORT", "];"],
  "Manage buddy": ["screens/Community/index.tsx", 'title="Manage"', "Leave Buddy"],
};

/** `icon: "x"`, `leftIcon="x"`, `leftIcon={icons.x}` or `iconTileFor(icons.x)].bg`, with an own `tile: "y"` after it. */
const ROW = /(?:\bicon: |leftIcon=\{?|iconTileFor\((?=icons\.\w+\)\]\.bg))(?:"([a-z0-9-]+)"|icons\.(\w+))(?:,\s*tile: "(\w+)")?/g;

const rowsOf = ([file, from, to]: [string, string, string?]) => {
  const source = readFileSync(join(__dirname, "..", "..", file), "utf8");
  const start = source.indexOf(from);
  const part = source.slice(start, to ? source.indexOf(to, start) : undefined);
  return [...part.matchAll(ROW)].map(([, name, key, own]) => {
    const icon = (name ?? icons[key as keyof typeof icons]) as IconName;
    return { icon, tile: own ?? iconTileFor(icon) };
  });
};

describe("icon tiles", () => {
  it.each(Object.entries(SCREENS))("%s: two rows next to each other never share a colour", (_, where) => {
    const rows = rowsOf(where);
    expect(rows.length).toBeGreaterThan(1);
    const same = rows.filter((row, i) => i > 0 && row.tile === rows[i - 1].tile);
    expect(same).toEqual([]);
  });
});
