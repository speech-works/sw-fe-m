#!/usr/bin/env node
/**
 * Makes the folder that goes to the file server: one folder per preview story, as the founder approved it, plus the link to the app.
 *   node scripts/stories/build-stories.mjs <approved stories> <out>
 * <approved stories> holds one folder (or symlink) per story: chair/, dog/ ... each with index.html and last/index.html.
 * The approved files are only read. What changes in the copy: app-bridge.js in both pages, the phone's edges come from the app when it sends them,
 * and the working comments are gone, because the folder is public.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { minify } from "terser";

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error("node build-stories.mjs <approved stories> <out>");
const here = dirname(fileURLToPath(import.meta.url));
const bridge = readFileSync(join(here, "app-bridge.js"), "utf8");
/** The same names as in app/constants/previewStories.ts; its test compares both lists. */
export const STORIES = JSON.parse(readFileSync(join(here, "stories.json"), "utf8"));
const out = resolve(to);
if (existsSync(out) && !existsSync(join(out, ".stories"))) throw new Error(`${out} exists and is not a stories folder`);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, ".stories"), "");

/** Left over from drawing the story, never used by it. */
const WORK_FILE = /\/(\.[^/]*|test\.html)$/;
const edges = (s) => s.replace(/env\(safe-area-inset-(top|bottom)(?:,\s*[^()]*)?\)/g, "var(--edge-$1,$&)");
/** On short screens the last page drops the phone's top edge (in a browser there is none). In the app there is one: the close button must not sit under the clock. */
const SHORT_X = ".x{margin-top:4px;";
const shortScreen = (s, name) => {
  if (s.split(SHORT_X).length !== 2) throw new Error(`${name}: the last page's rule for short screens changed`);
  // padding: iOS 18 and older give every button side padding, which pushes the X off the headline's edge
  return s.replace(SHORT_X, ".x{margin-top:calc(var(--edge-top,0px) + 4px);").replace("</head>", "<style>.x{padding:0}</style></head>");
};
/** Names and code stay as they are: a story's scripts share their names with each other. */
const noJsComments = async (s) => (await minify(s, { compress: false, mangle: false, format: { comments: false, inline_script: true } })).code;
const noCssComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const noHtmlComments = async (s) => {
  const parts = s.split(/(<(?:script|style)\b[^>]*>)([\s\S]*?)(?=<\/(?:script|style)>)/);
  for (let i = 1; i < parts.length; i += 3) {
    if (parts[i].startsWith("<style")) parts[i + 1] = noCssComments(parts[i + 1]);
    else if (parts[i + 1].trim()) parts[i + 1] = await noJsComments(parts[i + 1]);
  }
  return parts.map((t, i) => (i % 3 === 0 ? t.replace(/<!--[\s\S]*?-->/g, "") : t)).join("");
};
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
for (const name of STORIES) {
  const src = realpathSync(join(from, name)), dir = join(out, name);
  cpSync(src, dir, { recursive: true, dereference: true, filter: (f) => f === src || !WORK_FILE.test(f.slice(src.length)) });
  for (const page of ["index.html", "last/index.html"]) {
    const f = join(dir, page), s = readFileSync(f, "utf8");
    if (s.split("<head>").length !== 2) throw new Error(`${name}/${page}: no single <head>`);
    const own = page === "index.html" ? s : shortScreen(s, name);
    writeFileSync(f, own.replace("<head>", () => `<head><meta name="robots" content="noindex"><script>${bridge}</script>`));
  }
  const files = walk(dir);
  for (const f of files.filter((x) => /\.(css|html|js)$/.test(x))) {
    const s = readFileSync(f, "utf8"), n = edges(s);
    const clean = f.endsWith(".js") ? await noJsComments(n) : f.endsWith(".css") ? noCssComments(n) : await noHtmlComments(n);
    if (clean !== s) writeFileSync(f, clean);
  }
  console.log(name, files.length, "files", (files.reduce((a, f) => a + statSync(f).size, 0) / 1e6).toFixed(1), "MB");
}
