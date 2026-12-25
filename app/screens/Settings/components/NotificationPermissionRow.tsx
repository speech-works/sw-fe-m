import React from "react";
import { Linking } from "react-native";

import { ListItem, icons } from "../../../design-system";

/**
 * Shown while the phone has notifications off for the app. They said no, and
 * that is fine (master plan 13c, N04): no red, no dot, no "Not now". Only the
 * way back, for when they want it.
 */
export const NotificationPermissionRow: React.FC<{ divider: boolean }> = ({ divider }) => (
  <ListItem
    leftIcon={icons.reminder}
    label="Notifications are off"
    sublabel="You can turn them on any time"
    showChevron
    divider={divider}
    onPress={() => void Linking.openSettings().catch(() => {})}
  />
);
