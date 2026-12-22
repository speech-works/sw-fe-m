import React, { useEffect, useRef } from "react";
import { View } from "react-native";
import { Pip, type PipHandle } from "../Pip/Pip";
import type { AvatarManifest } from "../../types/avatar";

export type PersonMood = "smile" | "talk" | "listen" | "hush" | "think" | "wait" | "help";

/** The mouth moves in uneven steps, like speech. */
const MOUTH_MS = [270, 240, 310, 250, 430];

/** Where the eyes go, and the face. The other person's picture is at the lower right. */
const STILL_FACE = {
  smile: { face: "smile", look: "off" },
  wait: { face: "smile", look: [0.4, -0.2] },
  listen: { face: "listening", look: [0.8, 0.8] },
  hush: { face: "warm", look: [0.8, 0.8] },
  think: { face: "thinking", look: [-0.8, -0.7] },
  help: { face: "warm", look: [0.8, 0.8] },
} as const;

/** One person in a circle. A live kit avatar, cut only by the circle. */
export const CallPerson: React.FC<{
  look: AvatarManifest;
  size: number;
  /** Avatar width over circle width. */
  fill: number;
  backdrop: string;
  mood: PersonMood;
  /** Nods once each time this number changes. */
  nods?: number;
}> = ({ look, size, fill, backdrop, mood, nods = 0 }) => {
  const person = useRef<PipHandle>(null);
  const width = size * fill;
  const height = (width * 322) / 372;

  useEffect(() => {
    if (mood !== "talk") {
      const { face, look: gaze } = STILL_FACE[mood];
      void person.current?.perform([{ at: 0, face, look: gaze === "off" ? "off" : [gaze[0], gaze[1]] }]);
      if (mood === "help") void person.current?.body("nod"); // "yes": the head dips, so it stays in the circle
      return;
    }
    void person.current?.perform([{ at: 0, look: "off" }]);
    let step = 0;
    let timer: ReturnType<typeof setTimeout>;
    const speak = () => {
      person.current?.face(step % 2 ? "calm" : "smile");
      timer = setTimeout(speak, MOUTH_MS[step++ % MOUTH_MS.length]);
    };
    timer = setTimeout(speak, 120);
    return () => clearTimeout(timer);
  }, [mood]);

  useEffect(() => {
    if (nods > 0) void person.current?.body("nod");
  }, [nods]);

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: "hidden", backgroundColor: backdrop }}>
      <View style={{ position: "absolute", left: (size - width) / 2 + width * 0.012, top: size - height + size * 0.08 }}>
        <Pip ref={person} look={look} size={width} face="smile" blob={false} labNoCut />
      </View>
    </View>
  );
};
