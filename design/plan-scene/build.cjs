// DEV ONLY: builds app/assets/membership/plan-scene.png, @2x, @3x (node design/plan-scene/build.cjs; needs rsvg-convert
// and the sw-landing checkout next to this repo for the sky pieces).
// Plan-screen scene, redrawn with the app's CURRENT avatar kit (app/components/KitAvatar/kit, = sw-characters).
// Same layout as the K3 scene (Desktop/SW-Release-2026-11-06/.../kit-scenes/build.cjs): sky, clouds, sparkles and birds
// (program-cover scene kit), heads peeking up from the website's speech-bubble edge, transparent below the edge.
// Everything sits below y 170 of 560, so the app's short-screen crop (top 22%) only takes empty sky.
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const KIT = 'sw-landing/artwork/program-covers/scenes/kit.cjs';
const k = require([path.join(__dirname, '../../..', KIT), path.join(process.env.HOME, 'Documents/speechworks-2', KIT)].find((f) => fs.existsSync(f)));
const { figure } = require('./fig.cjs');
const { INK, CREAM, cloud, sparkle, bird } = k;
const W = 900, H = 560, PALE = '#FFB580', LIME = '#C6F35B';
const CASTS = [require('./cast.json').pick];
const ROW = 278;           // kit figure row (of 310) that sits on the edge: just below the collar's widest point
const K = 900 / 390, CUT = 190.67;
const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return u*u*u*p0 + 3*u*u*t*p1 + 3*u*t*t*p2 + t*t*t*p3; };
const segs = [[0,22,66,22,99,49,181,49],[181,49,219,49,237,44,259,42],[289,42,332,47,347,22,390,22]];
const curve = (x9) => { const x = x9 / K; let best = 22;
  for (const g of segs) for (let i = 0; i <= 200; i++) { const t = i / 200; const bx = bez(g[0],g[2],g[4],g[6],t); if (Math.abs(bx - x) < 1) best = bez(g[1],g[3],g[5],g[7],t); }
  if (x > 259 && x < 289) best = 42;
  return (CUT + best) * K; };
function place(look, x, w, id, defs, row = look.row ?? ROW) {
  const h = w * 310 / 320, cx = x + w / 2, d = w * 0.3, s = w / 320;
  const th = Math.atan2(curve(cx + d) - curve(cx - d), 2 * d) + (look.tilt || 0) * Math.PI / 180;
  const y = curve(cx) + 4 - h / 2 - (row * s - h / 2) * Math.cos(th);
  const f = figure(look, id); defs.push(f.defs);
  return `<g transform="rotate(${(th * 180 / Math.PI).toFixed(1)} ${cx} ${y + h / 2})"><g transform="translate(${x} ${y}) scale(${s})">${f.g}</g></g>`;
}
function scene(cast, sky = true) {
  const defs = [];
  let b = '';
  if (sky) {
  b += cloud(40, 255, 180, PALE, 0) + cloud(640, 240, 200, PALE, 0);
  b += sparkle(440, 200, 26, LIME, `stroke="${INK}" stroke-width="4"`) + sparkle(290, 232, 15, CREAM, `stroke="${INK}" stroke-width="4"`) + sparkle(600, 190, 16, CREAM, `stroke="${INK}" stroke-width="4"`);
  b += bird(520, 245, 18) + bird(560, 268, 12);
  }
  // draw order: the cast file lists back to front
  cast.people.forEach((p, i) => { b += place(p, p.x, p.w, `${cast.id}${i}`, defs); });
  return { defs: defs.join(''), body: b };
}
function planScene(cast, sky = true) {
  const F = 'M0 22C66 22 99 49 181 49C219 49 237 44 259 42C262 59 255 71 247 79C268 78 286 59 289 42C332 47 347 22 390 22V-1H0Z';
  const O = F.replace('V-1H0Z', '');
  const sh = 390 * 560 / 900, cut = sh - 52, Ht = Math.ceil(cut + 82), sc = 390 / 900;
  const s = scene(cast, sky);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 ${Ht}" width="390" height="${Ht}"><defs>${s.defs}<clipPath id="edge"><path transform="translate(0 ${cut})" d="${F.replace('V-1H0Z', `V${-cut - 1}H0Z`)}"/></clipPath><clipPath id="fr"><rect width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#edge)"><rect width="390" height="${Ht}" fill="#FF9040"/><g transform="scale(${sc})" clip-path="url(#fr)">${s.body}</g></g><path transform="translate(0 ${cut})" d="${O}" fill="none" stroke="#141311" stroke-width="2.6"/></svg>`;
}
// Two pictures, same size and same people: plan-scene (with the sky pieces) and plan-scene-tight (plain orange sky, for
// very short screens, where the app crops it down to just above the heads).
//   node design/plan-scene/build.cjs [--cast other.json] [--out dir]
module.exports = { planScene };
if (require.main === module) {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
  const cast = arg('--cast') ? JSON.parse(fs.readFileSync(arg('--cast'), 'utf8')).pick : CASTS[0];
  const out = arg('--out', path.join(__dirname, '../../app/assets/membership'));
  fs.mkdirSync(out, { recursive: true });
  for (const [name, sky] of [['plan-scene', true], ['plan-scene-tight', false]]) {
    const f = path.join(require('os').tmpdir(), `${name}.svg`);
    fs.writeFileSync(f, planScene(cast, sky));
    for (const [sfx, w] of [['', 390], ['@2x', 780], ['@3x', 1170]]) execFileSync('rsvg-convert', ['-w', String(w), f, '-o', path.join(out, `${name}${sfx}.png`)]);
  }
  console.log('built', out);
}
