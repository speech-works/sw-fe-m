import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Icon,
  ProgressRing,
  Sheet,
  Text,
  icons,
  size,
  spacing,
  useTheme,
} from "../design-system";
import { useEnergy } from "../hooks/useEnergy";
import { useEventStore } from "../stores/events";
import { EVENT_NAMES } from "../stores/events/constants";
import { useUserStore } from "../stores/user";
import { ANALYTICS_EVENTS } from "../util/analytics/analyticsEvents";
import { track } from "../util/analytics/postHog";
import { nextPracticeText } from "../util/functions/energy";
import { SPOT, SpotArc } from "./SpotArc";
import { NoEnergyLead } from "./Friends/FriendLeads";
import { UserAvatar } from "./UserAvatar";

const AVATAR = 124;

/**
 * A practice was refused because there is no energy left. Mounted once, at the
 * app root, and shown by the API layer, so every practice gets the same answer:
 * when the next one opens.
 */
const EnergySheet: React.FC = () => {
  const { colors } = useTheme();
  const { events, clear } = useEventStore();
  const [visible, setVisible] = useState(false);
  const energy = useEnergy(visible);
  /** Where a tap leads, once the sheet is gone. */
  const after = useRef<(() => void) | null>(null);
  const manifest = useUserStore((s) => s.user?.avatarManifest);

  useEffect(() => {
    if (!events.some((event) => event.name === EVENT_NAMES.SHOW_NO_ENERGY)) return;
    clear(EVENT_NAMES.SHOW_NO_ENERGY);
    // The refusal is newer than what the app knew.
    void useUserStore.getState().fetchUser();
    track(ANALYTICS_EVENTS.STAMINA_DEPLETED);
    setVisible(true);
  }, [events, clear]);

  const left = energy?.practices ?? 0;
  const next = left === 0 && energy?.nextAt ? nextPracticeText(energy.nextAt, new Date()) : null;

  return (
    <Sheet
      visible={visible}
      onClose={() => setVisible(false)}
      onDismissed={() => {
        after.current?.();
        after.current = null;
      }}
      exclusive
    >
      <View style={styles.body}>
        <View style={styles.picture}>
          <SpotArc count={energy?.full ?? 5} done={left} icon={icons.energy}>
            {(i) =>
              // The one that is coming back now fills up round its edge.
              i === left ? (
                <ProgressRing
                  progress={energy?.next ?? 0}
                  size={SPOT}
                  strokeWidth={3}
                  color={colors.accentGraphic}
                  trackColor={colors.surface.track}
                >
                  <Icon name={icons.energy} size={size.iconSm} color={colors.text.secondary} />
                </ProgressRing>
              ) : (
                <Icon name={icons.energy} size={size.iconSm} color={colors.text.tertiary} />
              )
            }
          </SpotArc>
          <View style={styles.avatar}>
            <UserAvatar manifest={manifest} size={AVATAR} />
          </View>
        </View>

        {next ? (
          <View style={styles.words} accessible accessibilityLabel={`${next.label}, ${next.time}`}>
            <Text variant="title" color="secondary">
              {next.label}
            </Text>
            <Text variant="screenTitle" numberOfLines={1} adjustsFontSizeToFit>
              {next.time}
            </Text>
          </View>
        ) : (
          <Text variant="h1" center>
            {left > 0 ? "You can practice again" : "No energy left right now"}
          </Text>
        )}
        {left === 0 ? (
          <NoEnergyLead
            go={(then) => {
              after.current = then;
              setVisible(false);
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
};

export default EnergySheet;

const styles = StyleSheet.create({
  body: { gap: spacing["2xl"], paddingVertical: spacing.lg },
  picture: { alignItems: "center" },
  // Its middle sits on the arc's own centre.
  avatar: { marginTop: -AVATAR / 2 },
  words: { alignItems: "center" },
});
