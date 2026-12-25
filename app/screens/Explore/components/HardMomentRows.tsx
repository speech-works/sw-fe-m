import { useNavigation } from "@react-navigation/native";
import React from "react";
import { StyleSheet, View } from "react-native";
import { ListItem, Text, icons, radius, space, useTheme } from "../../../design-system";

const ROWS = [
  { route: "ComingUp", icon: icons.plannedDay, label: "Something coming up", sub: "An interview, a call, a date" },
  { route: "OwnCall", icon: icons.call, label: "A call you keep putting off", sub: "Practice it first" },
  { route: "KindWords", icon: icons.heart, label: "After a bad moment", sub: "Say something kind to yourself" },
] as const;

/** Help right before and right after a hard moment (founder picks, 25 Dec 2026). */
export default function HardMomentRows() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  return (
    <View style={styles.box}>
      <Text variant="h3">Hard moments</Text>
      <View style={[styles.group, { backgroundColor: colors.surface.default }]}>
        {ROWS.map((row, i) => (
          <ListItem
            key={row.route}
            leftIcon={row.icon}
            label={row.label}
            sublabel={row.sub}
            showChevron
            divider={i < ROWS.length - 1}
            onPress={() => navigation.navigate(row.route)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.groupGap },
  group: { borderRadius: radius.card, overflow: "hidden" },
});
