/**
 * DEV ONLY (web preview page): one Explore "Jump In" tile's Pip, alone on a transparent page, so
 * design/practice-tiles/render.mjs can shoot it to the PNGs in app/assets/practice-tiles/.
 * Link: http://localhost:8096/#tiles=<reading|fun|cognitive|exposure>
 *
 * Pip's props for the tiles are Pip-only parts (design/practice-tiles/pip-props.json): they join the kit catalog here, in
 * this page only, so the app's own drawer draws them exactly as it draws Pip. Users never get them (not in the app catalog).
 * Nothing in the normal app imports this file.
 */
import React from "react";
import { View } from "react-native";
import CATALOG from "../../components/KitAvatar/kit/catalog.json";
import { Pip, type PipFace, type PipMove } from "../../components/Pip/Pip";
import { ThemeProvider, useTheme } from "../../design-system";
import { DEFAULT_MANIFEST, type AvatarManifest } from "../../types/avatar";
import PROPS from "../../../design/practice-tiles/pip-props.json";
import TILES from "../../../design/practice-tiles/tiles.json";

Object.assign((CATALOG as any).parts, (PROPS as any).parts);

type Tile = { eyewear: string | null; eyewearColour: string; headgear?: string; headgearColour?: string; face: PipFace; hold: [PipMove, number] | null; blob: string };

/** Pip's own look (sw-characters kit/pip-looks.json "pip") with the tile's props. */
const pipLook = (t: Tile): AvatarManifest => ({
  version: 1,
  parts: { ...DEFAULT_MANIFEST.parts, face: "face." + t.face, hair: "hair.sweptquiff", eyewear: t.eyewear, headgear: t.headgear ?? null, collar: "collar.pip_jacket" },
  colors: { skin: "#C48650", hair: "#2A1D17", bg: "#000000", collar: "#2B2926", collarAccent: "#F76117", eyewear: t.eyewearColour, ...(t.headgearColour ? { headgear: t.headgearColour } : {}) } as any,
});

function Shot({ name }: { name: string }) {
  const { colors } = useTheme();
  const t = (TILES as any).tiles[name] as Tile | undefined;
  if (!t) return null;
  const size: number = (TILES as any).size;
  return (
    <View {...({ dataSet: { tileRoot: "1" } } as any)} style={{ width: size, height: (size * 322) / 372 }}>
      <Pip look={pipLook(t)} size={size} face={t.face} hold={t.hold} blobColour={(colors.accent as any)[t.blob]} />
    </View>
  );
}

export function PracticeTileLab() {
  const name = (typeof location !== "undefined" ? location.hash : "").replace("#tiles=", "");
  return (
    <ThemeProvider scheme="dark">
      <Shot name={name} />
    </ThemeProvider>
  );
}
