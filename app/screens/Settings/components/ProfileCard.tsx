import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";

import { KitAvatarStill } from "../../../components/KitAvatar/KitAvatarStill";
import PressableScale from "../../../components/PressableScale";
import { SoftLayers } from "../../../components/SoftLayers";
import { Icon, Text, icons, radius, space, spacing, useTheme } from "../../../design-system";
import { useUserStore } from "../../../stores/user";

const HEIGHT = 184;

/** The top of Settings (founder pick, 25 Dec 2026): you, big, standing on your card. All of it opens the profile. */
export function ProfileCard({ level, onPress }: { level: number | null; onPress: () => void }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const user = useUserStore((s) => s.user);
  const cardWidth = width - space.screenX * 2;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${user?.name ?? "You"}${level ? `, level ${level}` : ""}. View profile`}
      style={[styles.card, { backgroundColor: colors.surface.elevated }]}
    >
      <SoftLayers x={cardWidth - 96} y={120} />
      <View style={styles.avatar}>
        <KitAvatarStill manifest={user?.avatarManifest} size={HEIGHT} variant="edge" />
      </View>
      <View style={[styles.words, { width: cardWidth - HEIGHT * 0.86 }]}>
        <View style={styles.name}>
          <Text variant="h1" numberOfLines={2}>
            {user?.name}
          </Text>
          {level ? (
            <Text variant="bodySm" color="secondary">
              Level {level}
            </Text>
          ) : null}
        </View>
        <View style={styles.link}>
          <Text variant="title" color="accent">
            View profile
          </Text>
          <Icon name={icons.chevronRight} size={18} color={colors.text.accent} />
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { height: HEIGHT, borderRadius: radius.card, overflow: "hidden" },
  avatar: { position: "absolute", right: spacing.xs, bottom: 0 },
  words: { flex: 1, padding: spacing["2xl"], paddingRight: 0, justifyContent: "space-between" },
  name: { gap: spacing.xs },
  link: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
});
