// DEV ONLY: the people on Explore's four "Jump In" tiles (founder, 2026-12-24), as SVG on a 180 x 200 card.
// Only our own avatar kit: what each tile means comes from where they look and who is with them, never from invented props.
// The moving backgrounds are not here: app/screens/Explore/components/PracticeTileArt.tsx draws them.
const { figure, CAT } = require("../plan-scene/fig.cjs");
// The saint's topknot, long beard and shawl come from the kit's next batch (feat/avatar-parts-expansion). Delete this file once the
// app catalog has them.
for (const [id, part] of Object.entries(require("./saint-parts.json"))) CAT.parts[id] ??= part;

// The kit's sideways eyes, a little further to the side, so two people on one card look at each other.
const EYES = [["405.4", "418"], ["390.3", "403"], ["423.6", "436"], ["623.8", "646"], ["608.7", "631"], ["642", "664"]];
const side = EYES.reduce((t, [a, b]) => t.replace(`cx="${a}"`, `cx="${b}"`), CAT.parts["face.listening"].layers.main);
const mouthAt = (t) => t.indexOf("/>", t.indexOf('<path d="M480.1 587.5')) + 2; // the mouth comes after the nose
const smile = CAT.parts["face.smile"].layers.main;
CAT.parts["face.tile_look"] = { ...CAT.parts["face.listening"], id: "face.tile_look", layers: { main: side } };
CAT.parts["face.tile_talk"] = { ...CAT.parts["face.smile"], id: "face.tile_talk", layers: { main: side.slice(0, mouthAt(side)) + smile.slice(mouthAt(smile)) } };

let n = 0;
/** One person: the middle of the head lands on (x, y). */
function who(look, x, y, s, { rot = 0, flip = false } = {}) {
  const f = figure(look, "tile" + n++);
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${flip ? -s : s} ${s}) translate(-160 -132)"><defs>${f.defs}</defs>${f.g}</g>`;
}
/** The kit's shawl is denim; the saint's is saffron over a cream robe. */
const saffron = (svg) => svg.replace(/#5577AA/gi, "#FF9F3D").replace(/#3A5A8C/gi, "#D9731A").replace(/#263C5B/gi, "#F08A24").replace(/#FDFCFA/gi, "#FFF4E6");

module.exports = {
  // looks up and reads the word on the card
  reading: who({ parts: { hair: "hair.curly", eyewear: "eyewear.round", face: "face.thinking", collar: "collar.v4_big_flaps_n" }, colors: { skin: "#8A5636", hair: "#1F1916", collar: "#FFF4E6", eyewear: "#C6432B" } }, 90, 164, 0.69),
  // tilts in, playing a character
  fun: who({ parts: { hair: "hair.quiff", headgear: "headgear.cowboy", beard: "beard.moustache", face: "face.laugh", collar: "collar.v4_scarf_long_n" }, colors: { skin: "#EDBE92", hair: "#5A2E1C", collar: "#2E7D6B", headgear: "#B4713A", beard: "#5A2E1C" } }, 100, 143, 0.49, { rot: -12 }),
  // a meditating saint: no religious marks
  cognitive: saffron(who({ parts: { hair: "hair.topknot", beard: "beard.long", face: "face.proud", collar: "collar.v4_shawl_ruched_n" }, colors: { skin: "#C48650", hair: "#F4EFE7", beard: "#F4EFE7", collar: "#F08A24", accent2: "#FF9F3D" } }, 90, 140, 0.5)),
  // speaks to a person, and they look at each other
  exposure:
    who({ parts: { hair: "hair.bobside", eyewear: "eyewear.square", face: "face.tile_look", collar: "collar.v4_jacket_tie_n" }, colors: { skin: "#F1CDB0", hair: "#C9C3BB", collar: "#2E7D6B", eyewear: "#141311" } }, 133, 147, 0.41, { rot: -8, flip: true }) +
    who({ parts: { hair: "hair.sweptquiff", face: "face.tile_talk", collar: "collar.v4_jc_notch_n" }, colors: { skin: "#6B4028", hair: "#17120F", collar: "#2F4B7C" } }, 46, 147, 0.42, { rot: 8 }),
};
