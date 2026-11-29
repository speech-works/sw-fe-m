#!/usr/bin/env node
/**
 * DEV ONLY: shoots the Explore "Jump In" tile art (Pip per tile) into app/assets/practice-tiles/<name>.png, @2x, @3x.
 *   node design/practice-tiles/render.mjs [name ...] [--base http://localhost:8096] [--out app/assets/practice-tiles]
 * Needs the web preview running (npx expo start --web --port 8096) and playwright-core + a Chromium, found the same way as
 * scripts/shoot-preview.mjs. The page is app/screens/FxLab/PracticeTileLab.tsx (#tiles=<name>); the looks are tiles.json.
 * Reduced motion is on, so Pip stands still on his face (no blink in a shot); a held hand pose is drawn as held.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import os from "node:os";

const here = dirname(new URL(import.meta.url).pathname), root = join(here, "../..");
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const base = flag("--base", "http://localhost:8096"), out = flag("--out", join(root, "app/assets/practice-tiles"));
const TILES = JSON.parse(readFileSync(join(here, "tiles.json"), "utf8"));
const names = args.length ? args : Object.keys(TILES.tiles);

let pw;
for (const r of [root, "/Users/mayankav/Documents/speechworks-2/sw-landing"]) { try { pw = createRequire(join(r, "package.json"))("playwright-core"); break; } catch { /* next */ } }
if (!pw) { console.error("playwright-core not found"); process.exit(1); }
const cache = join(os.homedir(), "Library/Caches/ms-playwright"); let exe;
try { const d = readdirSync(cache).filter(x => x.startsWith("chromium-")).sort().pop(); if (d) for (const p of ["chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium", "chrome-mac/Chromium.app/Contents/MacOS/Chromium", "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"]) if (existsSync(join(cache, d, p))) { exe = join(cache, d, p); break; } } catch { /* default */ }

mkdirSync(out, { recursive: true });
const browser = await pw.chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) });
for (const name of names) {
  for (const scale of [1, 2, 3]) {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 400 }, deviceScaleFactor: scale, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(`${base}/#tiles=${name}`, { waitUntil: "load", timeout: 180000 });
    await page.waitForSelector('[data-tile-root="1"]', { timeout: 180000 });
    await page.evaluate(() => { for (const el of [document.documentElement, document.body, document.getElementById("root")]) if (el) el.style.background = "transparent"; });
    await page.waitForTimeout(2500);
    const file = join(out, `${name}${scale === 1 ? "" : `@${scale}x`}.png`);
    await page.locator('[data-tile-root="1"]').screenshot({ path: file, omitBackground: true });
    console.log("saved", file);
    await ctx.close();
  }
}
await browser.close();
