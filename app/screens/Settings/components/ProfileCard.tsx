import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Path } from "react-native-svg";

import { closed } from "../../../components/CallStage/shapes";
import { KitAvatarStill } from "../../../components/KitAvatar/KitAvatarStill";
import PressableScale from "../../../components/PressableScale";
import { Icon, Text, icons, radius, space, spacing, useTheme, withAlpha } from "../../../design-system";
import { useUserStore } from "../../../stores/user";

const HEIGHT = 184;
/** The soft layers from the end of a practice, in one flat colour. */
const ART = 400;
const LAYERS = [1, 0.8, 0.62, 0.45];
const LAYER_ALPHA = 0.16;
const layer = (share: number, turn: number) =>
  closed(ART / 2, 48, (a) => ((ART * share) / 2) * (0.9 + 0.055 * Math.sin(2 * a + 0.8 + turn) + 0.045 * Math.sin(3 * a - turn)));
const PATHS = LAYERS.map((share, i) => layer(share, i * 0.22));

/** The top of Settings (founder pick, 25 Dec 2026): you, big, standing on your card. All of it opens the profile. */
export function ProfileCard({ level, onPress }: { level: number; onPress: () => void }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const user = useUserStore((s) => s.user);
  const cardWidth = width - space.screenX * 2;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${user?.name ?? "You"}, level ${level}. View profile`}
      style={[styles.card, { backgroundColor: colors.surface.elevated }]}
    >
      <Svg width={ART} height={ART} style={[styles.art, { left: cardWidth - 96 - ART / 2, top: 120 - ART / 2 }]}>
        {PATHS.map((d) => (
          <Path key={d} d={d} fill={withAlpha(colors.accent.info, LAYER_ALPHA)} />
        ))}
      </Svg>
      <View style={styles.avatar}>
        <KitAvatarStill manifest={user?.avatarManifest} size={HEIGHT} variant="edge" />
      </View>
      <View style={[styles.words, { width: cardWidth - HEIGHT * 0.86 }]}>
        <View style={styles.name}>
          <Text variant="h1" numberOfLines={2}>
            {user?.name}
          </Text>
          <Text variant="bodySm" color="secondary">
            Level {level}
          </Text>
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
  art: { position: "absolute" },
  avatar: { position: "absolute", right: spacing.xs, bottom: 0 },
  words: { flex: 1, padding: spacing["2xl"], paddingRight: 0, justifyContent: "space-between" },
  name: { gap: spacing.xs },
  link: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
});
