import React, { useEffect, useState } from "react";
import { BackHandler, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FRIENDS, type FriendId } from "../../friends/friends";
import { Button, IconButton, Text, haptics, icons, radius, space, spacing, useTheme } from "../../design-system";
import PressableScale from "../PressableScale";
import { CharmArt } from "./CharmArt";
import { Rings } from "./pieces";

const TILE = 84;

/** Before a call: take one charm with you, or go without. `undefined` means they went back. */
export function CharmPick({ awake, onDone }: { awake: FriendId[]; onDone: (id: FriendId | null | undefined) => void }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [id, setId] = useState(awake[awake.length - 1]);
  const [area, setArea] = useState(0);
  const friend = FRIENDS[id];
  const ground = colors.accent[friend.tint];
  const art = Math.min(width * 0.52, area * 0.6, 260);
  useEffect(() => {
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onDone(undefined);
      return true;
    });
    return () => back.remove();
  }, [onDone]);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: ground }]} accessibilityViewIsModal>
      <StatusBar barStyle="dark-content" />
      <View style={styles.stage} onLayout={(e) => setArea(e.nativeEvent.layout.height)}>
        <Rings color={ground} width={width} middle={area / 2} />
        <CharmArt friend={friend} size={art} ground={ground} asleep={false} />
      </View>
      <View style={[styles.panel, { backgroundColor: colors.background.canvas, paddingBottom: inset.bottom + spacing.lg }]}>
        {awake.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
            {awake.map((x) => (
              <PressableScale
                key={x}
                onPress={() => {
                  haptics.selection();
                  setId(x);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected: x === id }}
                accessibilityLabel={`${FRIENDS[x].charm.name}. ${FRIENDS[x].charm.words}`}
                style={[styles.tile, { backgroundColor: colors.surface.elevated, borderColor: x === id ? colors.action.primary : colors.border.default }]}
              >
                <CharmArt friend={FRIENDS[x]} size={56} ground={colors.surface.elevated} asleep={false} />
              </PressableScale>
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.words}>
          <Text variant="h1" center>
            {friend.charm.words}
          </Text>
          <Text variant="body" color="secondary" center>
            {awake.length > 1 ? "Take one with you" : "Take it with you"}
          </Text>
        </View>
        <View style={styles.buttons}>
          <Button label="Start the call" leftIcon={icons.call} onPress={() => onDone(id)} />
          <Button label="Go without" variant="secondary" onPress={() => onDone(null)} />
        </View>
      </View>
      <View style={[styles.close, { top: inset.top + space.inlineGap }]}>
        <IconButton name={icons.back} accessibilityLabel="Go back" onPress={() => onDone(undefined)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  panel: { borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, paddingTop: spacing["2xl"], gap: spacing["2xl"] },
  tiles: { flexGrow: 1, justifyContent: "center", gap: spacing.lg, paddingHorizontal: space.screenX },
  tile: { width: TILE, height: TILE, borderRadius: radius.card, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  words: { gap: spacing.sm, paddingHorizontal: space.screenX },
  buttons: { gap: spacing.md, paddingHorizontal: space.screenX },
  close: { position: "absolute", left: space.screenX },
});
