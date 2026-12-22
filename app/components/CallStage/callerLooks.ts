import { DEFAULT_MANIFEST, type AvatarManifest } from "../../types/avatar";

/**
 * How each person on a practice call looks, built from the avatar kit. Keyed by
 * the name the server sends. A name we do not know gets one of these looks,
 * always the same one.
 */
interface Look {
  skin: string;
  hairColour: string;
  hair: string;
  collar: string;
  collarColour: string;
  beard?: string;
  headgear?: string;
  headgearColour?: string;
  eyewear?: string;
}

const SKIN = { fair: "#F5D5BC", light: "#E8B98A", tan: "#C68642", warm: "#A56A3D", brown: "#7A4A2B", deep: "#4E3325" };
const HAIR = { black: "#241E1A", brown: "#4A362C", auburn: "#7A4530", blonde: "#C9A05A", grey: "#9B9691" };
const WEAR = { white: "#EDEDF0", navy: "#3A5A8C", wine: "#8E3B49", forest: "#3E7D63", coal: "#3A3A42", camel: "#C08A4E" };
const ORANGE = "#FF9040";

const POLO = "v4_polo_v4_n";
const ROLLNECK = "rollneck";
const SHAWL = "v4_shawl_plain_n";
const JACKET = "v4_jc_notch_n";
const TIE = "v4_jacket_tie_n";
const SHIRT_TIE = "v4_jc_tiecollar_n";
const MANDARIN = "mandarin";
const ROUND_COLLAR = "v4_pp_strings_n";

const LOOKS: Record<string, Look> = {
  alex: { skin: "#C98B5E", hairColour: "#3A241B", hair: "curly", collar: POLO, collarColour: ORANGE },
  ana: { skin: SKIN.light, hairColour: HAIR.auburn, hair: "bobside", collar: ROLLNECK, collarColour: WEAR.forest },
  ananya: { skin: SKIN.warm, hairColour: HAIR.black, hair: "waves", collar: JACKET, collarColour: WEAR.wine },
  anna: { skin: SKIN.fair, hairColour: HAIR.blonde, hair: "bob", collar: ROUND_COLLAR, collarColour: WEAR.wine },
  arun: { skin: SKIN.warm, hairColour: HAIR.black, hair: "sidepart", collar: TIE, collarColour: WEAR.navy, eyewear: "square" },
  ben: { skin: SKIN.fair, hairColour: HAIR.brown, hair: "quiff", collar: POLO, collarColour: WEAR.navy, headgear: "headset" },
  casey: { skin: SKIN.tan, hairColour: HAIR.brown, hair: "swoop", collar: ROLLNECK, collarColour: WEAR.camel },
  chris: { skin: SKIN.deep, hairColour: HAIR.black, hair: "crop", collar: SHIRT_TIE, collarColour: WEAR.forest },
  cinebot: { skin: SKIN.light, hairColour: HAIR.black, hair: "crop", collar: POLO, collarColour: WEAR.wine, headgear: "studiophones" },
  claire: { skin: SKIN.light, hairColour: HAIR.brown, hair: "bobside", collar: MANDARIN, collarColour: WEAR.navy, headgear: "headset" },
  david: { skin: SKIN.brown, hairColour: HAIR.grey, hair: "crop", collar: TIE, collarColour: WEAR.coal, beard: "stubble" },
  dispatch: { skin: SKIN.tan, hairColour: HAIR.black, hair: "crop", collar: POLO, collarColour: WEAR.camel, headgear: "headset", beard: "moustache" },
  emily: { skin: SKIN.fair, hairColour: HAIR.auburn, hair: "longwaves", collar: JACKET, collarColour: WEAR.navy },
  hannah: { skin: SKIN.fair, hairColour: HAIR.grey, hair: "bob", collar: JACKET, collarColour: WEAR.coal, eyewear: "round" },
  jamie: { skin: SKIN.warm, hairColour: HAIR.brown, hair: "roundcurls", collar: MANDARIN, collarColour: WEAR.forest },
  jordan: { skin: SKIN.brown, hairColour: HAIR.black, hair: "coily", collar: ROLLNECK, collarColour: WEAR.camel },
  kai: { skin: SKIN.tan, hairColour: HAIR.black, hair: "sweptquiff", collar: POLO, collarColour: WEAR.forest },
  lee: { skin: SKIN.light, hairColour: HAIR.black, hair: "sidepart", collar: SHIRT_TIE, collarColour: WEAR.wine },
  leo: { skin: SKIN.fair, hairColour: HAIR.brown, hair: "curly", collar: POLO, collarColour: WEAR.camel, beard: "stubble" },
  marcus: { skin: SKIN.deep, hairColour: HAIR.black, hair: "crop", collar: TIE, collarColour: WEAR.wine, beard: "full" },
  maria: { skin: SKIN.tan, hairColour: HAIR.brown, hair: "bobside", collar: SHAWL, collarColour: WEAR.forest, eyewear: "round" },
  maya: { skin: SKIN.brown, hairColour: HAIR.black, hair: "tallcurls", collar: ROLLNECK, collarColour: ORANGE },
  meera: { skin: SKIN.warm, hairColour: HAIR.black, hair: "bobside", collar: JACKET, collarColour: WEAR.forest, eyewear: "square" },
  mike: { skin: SKIN.light, hairColour: HAIR.brown, hair: "crop", collar: POLO, collarColour: WEAR.navy, beard: "full", headgear: "cap", headgearColour: WEAR.navy },
  "ms. chen": { skin: SKIN.light, hairColour: HAIR.black, hair: "bob", collar: JACKET, collarColour: WEAR.wine },
  noor: { skin: SKIN.tan, hairColour: HAIR.black, hair: "waves", collar: SHAWL, collarColour: WEAR.camel, eyewear: "round" },
  omar: { skin: SKIN.warm, hairColour: HAIR.black, hair: "curly", collar: ROLLNECK, collarColour: WEAR.navy, beard: "full" },
  pat: { skin: SKIN.brown, hairColour: HAIR.brown, hair: "crop", collar: POLO, collarColour: WEAR.forest, headgear: "headset" },
  priya: { skin: SKIN.warm, hairColour: HAIR.black, hair: "longwaves", collar: JACKET, collarColour: WEAR.navy },
  riya: { skin: SKIN.tan, hairColour: HAIR.black, hair: "waves", collar: ROUND_COLLAR, collarColour: WEAR.wine },
  sam: { skin: SKIN.light, hairColour: HAIR.auburn, hair: "swoop", collar: POLO, collarColour: WEAR.forest },
  sarah: { skin: SKIN.deep, hairColour: HAIR.black, hair: "boxbraids", collar: JACKET, collarColour: WEAR.camel },
  sofia: { skin: SKIN.light, hairColour: HAIR.brown, hair: "longwaves", collar: SHAWL, collarColour: WEAR.wine },
  taylor: { skin: SKIN.fair, hairColour: HAIR.blonde, hair: "fullswoop", collar: POLO, collarColour: WEAR.wine, headgear: "headset" },
  theo: { skin: SKIN.brown, hairColour: HAIR.black, hair: "coily", collar: SHAWL, collarColour: WEAR.navy, eyewear: "round" },
};

/** What the job adds to the person, whoever they are. */
const JOBS: [RegExp, Partial<Look>][] = [
  [/pizza/i, { headgear: "visor", headgearColour: ORANGE }],
  [/bakery/i, { headgear: "bandana", headgearColour: WEAR.wine }],
  [/customer|support|retention/i, { headgear: "headset" }],
];

const NAMES = Object.keys(LOOKS);
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const part = (slot: string, id?: string) => (id ? `${slot}.${id}` : null);

export function callerLook(name: string, job = ""): AvatarManifest {
  const key = name.trim().toLowerCase();
  const person = LOOKS[key] ?? LOOKS[NAMES[hash(key) % NAMES.length]];
  const look = { ...person, ...JOBS.find(([match]) => match.test(job))?.[1] };
  return {
    version: 1,
    parts: {
      ...DEFAULT_MANIFEST.parts,
      face: "face.smile",
      hair: part("hair", look.hair),
      collar: part("collar", look.collar),
      beard: part("beard", look.beard),
      headgear: part("headgear", look.headgear),
      eyewear: part("eyewear", look.eyewear),
    },
    colors: {
      ...DEFAULT_MANIFEST.colors,
      skin: look.skin,
      hair: look.hairColour,
      collar: look.collarColour,
      ...(look.headgearColour ? { headgear: look.headgearColour } : null),
    },
  };
}

/** The circle behind the person on the call. Art, like the kit's own backdrops. */
export const CALLER_BACKDROP = { dark: "#B79CEB", light: "#C9B5F2" } as const;
/** The soft shapes behind the two people: lighter at the top left. */
export const CALLER_BLOB = {
  dark: { from: "#CDB8F6", to: "#9F80DE" },
  light: { from: "#DCCDF9", to: "#B79CEB" },
} as const;
export const ME_BLOB = { from: "#8CC0FF", to: "#4A8BEA" } as const;
