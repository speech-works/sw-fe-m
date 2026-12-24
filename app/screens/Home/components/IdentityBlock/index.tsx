import { useFocusEffect, useIsFocused, useNavigation } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import PressableScale from "../../../../components/PressableScale";
import { UserAvatar } from "../../../../components/UserAvatar";
import {
  fonts,
  Icon,
  icons,
  ProgressRing,
  radius,
  size,
  spacing,
  Text,
  useTheme,
} from "../../../../design-system";
import { useEnergy } from "../../../../hooks/useEnergy";
import { useAvatarSavedStore } from "../../../../stores/avatarSaved";
import { useUserStore } from "../../../../stores/user";
import { WeekCard } from "../WeekCard";
import { useWeeklyCall } from "../WeekCard/useWeeklyCall";
import { AvatarSheen } from "./AvatarSheen";
import PriorityCard from "./PriorityCard";
import { usePriorityCard } from "./PriorityCard/usePriorityCard";

/**
 * Home's top row: the Weekly Call (or a card the server puts there) and the
 * person's own card. With no answer about the Weekly Call, their own card takes
 * the whole row.
 *
 * THE RING IS THEIR ENERGY (founder, 24 Dec 2026): how much they can still
 * practise. Each finished practice takes a fifth, and it comes back with time.
 * It never shows the level: a circle that closes for good says the journey ends.
 *
 * THE CARD'S HEIGHT IS FULL. minHeight 138 less padding leaves 106: the ring's
 * 70, one row of text at 28, and 8 between them. `space-between` does not warn
 * when a new line no longer fits, so check that sum first.
 */
const RING = { size: 70, stroke: 3 };

export const IdentityBlock: React.FC<{ refreshKey?: number }> = ({ refreshKey }) => {
  const { colors, elevation } = useTheme();
  const navigation = useNavigation<any>();
  const { user, fetchUser } = useUserStore();

  // The avatar and the rest of the profile are fresh after an activity.
  useFocusEffect(
    useCallback(() => {
      fetchUser();
    }, [fetchUser]),
  );

  /**
   * The new-avatar greeting. Claimed on focus, when they are really back on
   * Home. The flag is TAKEN, not read: with reduced motion the greeting is
   * skipped, not queued.
   */
  const reduced = useReducedMotion();
  const takeAvatarSaved = useAvatarSavedStore((s) => s.take);
  const [greeting, setGreeting] = useState(false);
  useFocusEffect(
    useCallback(() => {
      const justSaved = takeAvatarSaved();
      if (justSaved && !reduced) setGreeting(true);
    }, [takeAvatarSaved, reduced]),
  );

  // Null whenever there is nothing to show: loading, offline, nothing to say.
  const {
    card: priorityCard,
    queued: priorityCardQueued,
    acknowledge: acknowledgePriorityCard,
  } = usePriorityCard();
  const weeklyCall = useWeeklyCall(refreshKey);
  // Null until the server has said: the ring is then a plain frame.
  const energy = useEnergy(useIsFocused());

  const card = [
    styles.card,
    { backgroundColor: colors.surface.elevated, borderColor: colors.border.default },
    elevation.e2,
  ];

  return (
    <View style={styles.cards}>
      {/* An open call always comes first. The server also keeps the other
          cards back in the first week and while a call is open. */}
      {priorityCard && !weeklyCall?.open ? (
        <PriorityCard
          card={priorityCard}
          queued={priorityCardQueued}
          onAcknowledge={acknowledgePriorityCard}
        />
      ) : weeklyCall !== null ? (
        <WeekCard call={weeklyCall} style={card} />
      ) : null}

      <PressableScale
        onPress={() => navigation.navigate("AvatarStudio")}
        style={card}
        accessibilityRole="button"
        accessibilityLabel={
          (user?.avatarManifest ? "Your avatar. " : "Your avatar, not personalised yet. ") +
          (energy ? `Practices left: ${energy.practices}. ` : "") +
          "Opens the avatar studio."
        }
      >
        <View style={styles.inner}>
          <View style={styles.avatar}>
            <ProgressRing
              progress={(energy?.percent ?? 0) / 100}
              size={RING.size}
              strokeWidth={RING.stroke}
              color={colors.accentGraphic}
              trackColor={colors.surface.track}
            >
              {/* The ring's inside IS the avatar's frame (founder 2026-11-27): the circle cuts the figure and the body
                  runs on past it, so its bottom never shows. The head stays clear of it (kitLook RING). */}
              <UserAvatar manifest={user?.avatarManifest} size={RING.size - 2 * RING.stroke} shape="ring" />
            </ProgressRing>
          </View>

          <View style={styles.row}>
            <Text variant="h2" color="primary" numberOfLines={1} style={styles.name}>
              Avatar
            </Text>
            {energy ? (
              <View style={styles.energy}>
                <Icon name={icons.energy} size={size.iconXs} color={colors.text.accent} />
                <Text variant="caption" color="accent">
                  {energy.practices} left
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Mounted only for the second it takes to cross. */}
        {greeting ? <AvatarSheen play onDone={() => setGreeting(false)} /> : null}
      </PressableScale>
    </View>
  );
};

const styles = StyleSheet.create({
  cards: {
    flexDirection: "row",
    gap: spacing.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  energy: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  card: {
    flex: 1,
    minHeight: 138,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  inner: {
    flex: 1,
    justifyContent: "space-between",
  },
  avatar: {
    alignSelf: "flex-start",
  },
  name: {
    flexShrink: 1,
    letterSpacing: -0.3,
    fontFamily: fonts.extrabold,
  },
});
