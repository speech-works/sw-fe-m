import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from "react-native";

import { CrisisResource, crisisActionLabel, crisisActionUrl, useLocalHelpline } from "../api/crisis";
import { Button, Text, TextLink, icons, radius, space, spacing, useTheme } from "../design-system";
import { DEFAULT_MANIFEST, type AvatarManifest } from "../types/avatar";
import { handleLinkPress } from "../util/functions/externalLinks";
import { KitAvatarStill } from "./KitAvatar/KitAvatarStill";
import { SoftLayers } from "./SoftLayers";

const AVATAR = 184;
/** Someone who listens (founder pick, 25 Dec 2026). Art, like the people on a practice call. */
const LISTENER: AvatarManifest = {
  ...DEFAULT_MANIFEST,
  parts: {
    ...DEFAULT_MANIFEST.parts,
    face: "face.warm",
    hair: "hair.longwaves",
    headgear: "headgear.callheadset",
    collar: "collar.v4_shawl_plain_n",
  },
  colors: { ...DEFAULT_MANIFEST.colors, skin: "#E8B98A", hair: "#4A362C", collar: "#3E7D63" },
};

/**
 * Someone to talk to: the person's own country's helpline. On top of Programs
 * for a week after crisis help, and in a recommendation's slot when the
 * assessment marks someone in crisis. It names no state and makes no claim
 * about the person.
 */
const CrisisSupportCard = ({ resource: fromServer, style }: { resource: CrisisResource; style?: StyleProp<ViewStyle> }) => {
  const { colors } = useTheme();
  const width = useWindowDimensions().width - space.screenX * 2;
  const resource = useLocalHelpline(fromServer);
  const { emergencyNumber } = resource;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface.elevated }, style]}>
      <SoftLayers x={width - 84} y={140} />
      <View style={styles.avatar} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <KitAvatarStill manifest={LISTENER} size={AVATAR} variant="edge" />
      </View>
      <View style={styles.words}>
        <Text variant="h2">Someone to talk to</Text>
        {/* Every helpline with a number is open day and night; the list of helplines makes no such promise. */}
        <Text variant="bodySm" color="secondary" style={styles.line}>
          {resource.phone ? `${resource.helplineName}\nDay and night` : "Free helplines\nin your country"}
        </Text>
      </View>
      <View style={styles.actions}>
        <Button
          label={crisisActionLabel(resource)}
          leftIcon={resource.phone ? icons.call : undefined}
          fullWidth={false}
          onPress={() => handleLinkPress(crisisActionUrl(resource))}
        />
        {/* The helpline is someone to talk to; this is for immediate danger. */}
        {emergencyNumber ? (
          <View style={styles.link}>
            <TextLink label={`In danger now? Call ${emergencyNumber}`} onPress={() => handleLinkPress(`tel:${emergencyNumber}`)} />
          </View>
        ) : null}
      </View>
    </View>
  );
};

export default CrisisSupportCard;

const styles = StyleSheet.create({
  card: { minHeight: 208, borderRadius: radius.card, overflow: "hidden", padding: spacing["2xl"], justifyContent: "space-between", gap: spacing.xl },
  avatar: { position: "absolute", right: -spacing.lg, bottom: 0 },
  words: { gap: spacing.xs },
  /** Beside the avatar, never under it. */
  line: { paddingRight: AVATAR * 0.8 },
  /** TextLink centres itself; in a row it starts at the left, under the button. */
  link: { flexDirection: "row" },
  actions: { alignItems: "flex-start", gap: spacing.xs },
});
