#!/usr/bin/env node
/**
 * DEV ONLY: draws the people on Explore's "Jump In" tiles (people.cjs) into app/assets/practice-tiles/<name>.png, @2x, @3x.
 *   node design/practice-tiles/render.mjs [--out app/assets/practice-tiles]
 * Needs rsvg-convert (brew install librsvg).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const at = process.argv.indexOf("--out");
const out = at > 0 ? process.argv[at + 1] : join(here, "../../app/assets/practice-tiles");
const people = createRequire(import.meta.url)("./people.cjs");
mkdirSync(out, { recursive: true });
for (const [name, art] of Object.entries(people)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 200" width="180" height="200">${art}</svg>`;
  for (const [zoom, suffix] of [[1, ""], [2, "@2x"], [3, "@3x"]]) {
    execFileSync("rsvg-convert", ["-z", String(zoom), "-o", join(out, `${name}${suffix}.png`)], { input: svg });
  }
}
console.log("drawn", Object.keys(people).join(", "), "in", out);
