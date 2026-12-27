import type { AvatarManifest } from "../types/avatar";
import { LEILA_TALKS, ROSA_TALKS, SAM_TALKS, type Turn } from "./talks";

export type FriendId = "rosa" | "sam" | "leila";
/** The kinds of practice that count as a small task. The mood check is never one. */
export type TaskKind = "READING" | "FUN" | "COGNITIVE" | "EXPOSURE" | "VIDEO";

export interface Friend {
  id: FriendId;
  name: string;
  his: "his" | "her";
  look: AvatarManifest;
  tint: "warning" | "danger" | "info";
  /** The program this friend stands for. Everyday friends have none. */
  program?: { catalogKey: string; days: number; line: string };
  charm: {
    art: number;
    /** "Sam's watch" */
    name: string;
    /** What it reminds you of. Shown only once it is awake. */
    words: string;
    /** A line about it while the friend holds it out. */
    story: string;
  };
  /** The first is the meeting, the others are later visits. */
  talks: Turn[][];
  /** The three small tasks before this friend comes. */
  tasks: TaskKind[];
}

const look = (parts: Record<string, string | null>, colors: Record<string, string>) =>
  ({
    version: 1,
    parts: { bg: null, aura: null, head: "head.classic", face: "face.smile", hair: null, beard: null, headgear: null, eyewear: null, collar: "collar.v4_polo_v4_n", prop: null, ...parts },
    colors: { skin: "#C68642", hair: "#241E1A", bg: "#2E86AB", collar: "#3A5A8C", ...colors },
  }) as unknown as AvatarManifest;

/**
 * The people of "Who is next?". A new program needs only an entry here: a look
 * that matches the person on its cover, one charm picture and the words.
 * A program's charm must never be a free part of the Avatar Studio.
 */
export const FRIENDS: Record<FriendId, Friend> = {
  rosa: {
    id: "rosa",
    name: "Rosa",
    his: "her",
    look: look({ face: "face.warm", hair: "hair.waves", headgear: "headgear.sunhat", collar: "collar.v4_big_flaps_n" }, { skin: "#A56A3D", collar: "#8E3B49" }),
    tint: "danger",
    charm: { art: require("../assets/charms/coin.png"), name: "Rosa's coin", words: "I can just ask", story: "It has been in her pocket for years" },
    talks: ROSA_TALKS,
    tasks: ["READING", "VIDEO", "FUN"],
  },
  sam: {
    id: "sam",
    name: "Sam",
    his: "his",
    look: look({ hair: "hair.sidepart", eyewear: "eyewear.square", collar: "collar.v4_jacket_tie_n" }, { hair: "#3A3A3C", collar: "#2B3A55" }),
    tint: "warning",
    program: { catalogKey: "interview_ready", days: 14, line: "14 days, up to your own interview" },
    charm: { art: require("../assets/charms/watch.png"), name: "Sam's watch", words: "I can take my time", story: "He carries it to every interview" },
    talks: SAM_TALKS,
    tasks: ["EXPOSURE", "VIDEO", "READING"],
  },
  leila: {
    id: "leila",
    name: "Leila",
    his: "her",
    look: look({ face: "face.warm", headgear: "headgear.headscarf", collar: "collar.rollneck" }, { collar: "#8E3B49" }),
    tint: "info",
    program: { catalogKey: "art_of_disclosure", days: 7, line: "7 days. You decide who you tell." },
    charm: { art: require("../assets/charms/locket.png"), name: "Leila's locket", words: "I can say it first", story: "She opens it when she is ready" },
    talks: LEILA_TALKS,
    tasks: ["FUN", "VIDEO", "EXPOSURE"],
  },
};

export const PROGRAM_FRIENDS = Object.values(FRIENDS).filter((f) => f.program);
export const friendOfProgram = (catalogKey: string | null | undefined): Friend | null =>
  PROGRAM_FRIENDS.find((f) => f.program!.catalogKey === catalogKey) ?? null;
