/**
 * The user's own avatar showing a mood (founder, 2026-11-28): the mood check's faces are the person's own face, not
 * the old box faces. Angry and Sad use the kit's mood-only faces (cross, sad; never offered in the Studio).
 *
 * - MoodAvatarStill: a still picture, for the small tiles of the Home mood sheet.
 * - MoodAvatarLive: the live avatar (blink, glance, breath) for the big pictures (Mood check, Follow-up). When the mood
 *   changes, the face eases into it (the kit's face change, 340 ms) and the body makes one small move that fits it.
 *   Reduced motion: the face still changes; the body move is skipped (Pip handles both).
 *
 * The blob takes the mood's colour, as the old faces' plates did.
 */
import React, { memo, useEffect, useMemo, useRef } from "react";
import { MoodType } from "../../../../api/moodCheck/types";
import { Pip } from "../../../../components/Pip";
import type { MoodFace, PipBody, PipFace, PipHandle } from "../../../../components/Pip/Pip";
import { KitAvatarStill } from "../../../../components/KitAvatar/KitAvatarStill";
import { useUserStore } from "../../../../stores/user";
import { normalizeManifest, type AvatarManifest } from "../../../../types/avatar";

export const MOOD_FACE: Record<MoodType, PipFace | MoodFace> = {
  [MoodType.ANGRY]: "cross",
  [MoodType.CALM]: "calm",
  [MoodType.HAPPY]: "laugh",
  [MoodType.SAD]: "sad",
};

/** One small whole-body move per mood: a happy hop, a calm sway, a cross huff (pop), a sad sink (settle). */
export const MOOD_BODY: Record<MoodType, PipBody> = {
  [MoodType.ANGRY]: "pop",
  [MoodType.CALM]: "sway",
  [MoodType.HAPPY]: "hop",
  [MoodType.SAD]: "settle",
};

/** The user's saved avatar (the default avatar if they never saved one). */
export function useMyAvatar(): AvatarManifest {
  const manifest = useUserStore((s) => s.user?.avatarManifest);
  return useMemo(() => normalizeManifest(manifest), [manifest]);
}

const withFace = (m: AvatarManifest, face: string, blob: string): AvatarManifest => ({
  ...m,
  parts: { ...m.parts, face: "face." + face },
  colors: { ...m.colors, bg: blob },
});

export const MoodAvatarStill = memo(function MoodAvatarStill({ mood, size, blob }: { mood: MoodType; size: number; blob: string }) {
  const me = useMyAvatar();
  const look = useMemo(() => withFace(me, MOOD_FACE[mood], blob), [me, mood, blob]);
  return <KitAvatarStill manifest={look} size={size} />;
});

/**
 * Live. `mood` is the face it shows; a change of `mood` plays the change. `enterFrom`: start on that face and change to
 * `mood` a moment after mounting (the Follow-up opens on calm and turns to the mood picked on the screen before).
 */
export const MoodAvatarLive = memo(function MoodAvatarLive(
  { mood, size, blob, enterFrom }: { mood: MoodType; size: number; blob: string; enterFrom?: MoodType },
) {
  const me = useMyAvatar();
  // the look keeps the user's own face part: the shown face comes from Pip's face rig, so a mood change never rebuilds it
  const look = useMemo(() => withFace(me, "calm", blob), [me]); // eslint-disable-line react-hooks/exhaustive-deps -- blob is drawn by blobColour
  const pip = useRef<PipHandle>(null);
  const first = useRef(true);
  const play = (m: MoodType) => {
    pip.current?.face(MOOD_FACE[m]);
    void pip.current?.body(MOOD_BODY[m]);
  };
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (enterFrom === undefined || enterFrom === mood) return;
      const t = setTimeout(() => play(mood), ENTER_DELAY_MS);
      return () => clearTimeout(t);
    }
    play(mood);
  }, [mood]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Pip ref={pip} look={look} size={size} blobColour={blob} face={MOOD_FACE[enterFrom ?? mood]} />;
});

/** How long the Follow-up shows the calm face before it turns to the mood (the screen settles first). */
const ENTER_DELAY_MS = 450;
