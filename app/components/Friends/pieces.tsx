import React, { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { SvgAst, parse } from "react-native-svg";

import { type Friend, type TaskKind } from "../../friends/friends";
import { Icon, Text, icons, mix, radius, size, spacing, useTheme } from "../../design-system";
import { runIntent } from "../../screens/Home/components/IdentityBlock/PriorityCard/intents";
import type { AvatarManifest } from "../../types/avatar";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import { track } from "../../util/analytics/postHog";
import { navigate } from "../../util/functions/navigation";
import { KitAvatarStill } from "../KitAvatar/KitAvatarStill";
import { stillSvg } from "../KitAvatar/kitLook";
import PressableScale from "../PressableScale";

/** Someone you have not met: the same person in one flat colour. */
export const Shade = memo(function Shade({ look, size: s, color }: { look: AvatarManifest; size: number; color: string }) {
  const ast = useMemo(() => parse(stillSvg(look, "edge").replace(/#(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b/g, color).replace(/<(\w+)([^>]*?) (?:fill-)?opacity="[^"]*"/g, "<$1$2")), [look, color]);
  return <SvgAst ast={ast} override={{ width: s, height: s }} />;
});

/** The big soft circles behind a friend or a charm. */
export function Rings({ color, width, middle }: { color: string; width: number; middle: number }) {
  const { colors } = useTheme();
  return (
    <>
      {[1.5, 1.14, 0.8].map((q, i) => (
        <View
          key={q}
          style={{
            position: "absolute",
            width: width * q,
            height: width * q,
            borderRadius: width,
            left: (width - width * q) / 2,
            top: middle - (width * q) / 2,
            backgroundColor: mix(color, colors.surface.inverse, 0.09 * (i + 1)),
          }}
        />
      ))}
    </>
  );
}

export type From = "home" | "talk" | "energy" | "interview" | "charm";
/** The friend's program: the page with the price, or its days once it is owned. */
export const openProgramOf = (friend: Friend, packId: string | null | undefined, from: From) => {
  if (!friend.program) return;
  track(ANALYTICS_EVENTS.FRIEND_PROGRAM_OPENED, { friend: friend.id, from });
  void runIntent("PROGRAM_DETAIL", { navigate }, { catalogKey: friend.program.catalogKey, ...(packId ? { packId } : {}) });
};

export const openFriend = (params?: { wake?: Friend["id"] }) => navigate("FriendVisit", params);

/** The words follow the names in Jump In, so people know where to look. */
export const TASK_TEXT: Record<TaskKind, string> = {
  READING: "Read something out loud",
  FUN: "Do a Fun practice",
  COGNITIVE: "Do a Cognitive practice",
  EXPOSURE: "Do an Exposure practice",
  VIDEO: "Watch a Library video",
};
const STACK: Partial<Record<TaskKind, string>> = {
  READING: "ReadingPracticeStack",
  FUN: "FunPracticeStack",
  COGNITIVE: "CognitivePracticeStack",
  EXPOSURE: "ExposureStack",
};
export const openTask = (kind: TaskKind | null) => {
  if (kind === "VIDEO") return void runIntent("LIBRARY", { navigate });
  if (!kind) return void runIntent("EXPLORE_JUMP_IN", { navigate });
  navigate("Root", { screen: "EXPLORE", params: { screen: "DailyPracticeStack", params: { screen: STACK[kind] } } });
};

const FACE = 92;
/** One row that leads on: a face, what it is, and an arrow. */
export function FriendLead({ friend, shade, title, sub, onPress }: { friend: Friend; shade?: boolean; title: string; sub: string; onPress: () => void }) {
  const { colors } = useTheme();
  const ground = colors.surface.controlOnCard;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${sub}`}
      style={[styles.lead, { backgroundColor: ground, borderColor: colors.border.default }]}
    >
      <View style={styles.face}>
        {shade ? <Shade look={friend.look} size={FACE} color={mix(ground, colors.text.primary, 0.28)} /> : <KitAvatarStill manifest={friend.look} size={FACE} variant="edge" />}
      </View>
      <View style={styles.words}>
        <Text variant="title">{title}</Text>
        <Text variant="bodySm" color="secondary">
          {sub}
        </Text>
      </View>
      <Icon name={icons.forward} size={size.icon} color={colors.text.secondary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  lead: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    paddingRight: spacing.lg,
    minHeight: 84,
    overflow: "hidden",
  },
  face: { width: FACE, alignSelf: "flex-end", alignItems: "center", marginTop: -8 },
  words: { flex: 1, paddingVertical: spacing.md },
});
