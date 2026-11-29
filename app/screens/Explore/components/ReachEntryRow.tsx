import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React from "react";
import { StyleSheet, View } from "react-native";
import { ExploreStackParamList } from "../../../navigators/stacks/ExploreStack/types";
import { track } from "../../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../../util/analytics/analyticsEvents";
import { ListItem, icons, radius, useTheme } from "../../../design-system";

/**
 * A way into Reach from Explore (review R9, 2026-11-29).
 *
 * Reach was reachable only from Home's row, and that row steps aside while
 * the plan card is showing, so some days there was no path to it at all. One
 * plain row, always present: Reach has its own empty state for somebody who
 * has not set a goal yet, so the row never has to decide whether to show.
 */
export default function ReachEntryRow() {
  const { colors } = useTheme();
  const navigation =
    useNavigation<NativeStackNavigationProp<ExploreStackParamList>>();
  return (
    <View style={[styles.group, { backgroundColor: colors.surface.default }]}>
      <ListItem
        leftIcon={icons.checklist}
        label="Your goals and cards"
        sublabel="What you said you'd do, and what happened"
        showChevron
        onPress={() => {
          track(ANALYTICS_EVENTS.REACH_ENTRY_TAPPED, { surface: "explore" });
          navigation.navigate("Reach");
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: radius.card, overflow: "hidden" },
});
