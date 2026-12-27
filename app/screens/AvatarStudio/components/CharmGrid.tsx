import React, { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import { CharmArt } from "../../../components/Friends/CharmArt";
import { openProgramOf } from "../../../components/Friends/pieces";
import PressableScale from "../../../components/PressableScale";
import { Button, Sheet, Text, haptics, icons, radius, spacing, useTheme } from "../../../design-system";
import { FRIENDS, type FriendId } from "../../../friends/friends";
import { isAwake } from "../../../friends/game";
import { useFriendsStore } from "../../../stores/friends";

const COLUMNS = 3;
const ART = 72;

/** The charms your friends gave you. Awake: in colour with its words. Asleep: a silhouette with whose it is. */
export function CharmGrid({ width }: { width: number }) {
  const { colors } = useTheme();
  const state = useFriendsStore();
  const [open, setOpen] = useState<FriendId | null>(null);
  const [shown, setShown] = useState(false);
  const after = useRef<(() => void) | null>(null);
  const mine = (Object.keys(state.met) as FriendId[]).sort((a, b) => state.met[a]! - state.met[b]!);
  if (!mine.length)
    return (
      <Text variant="body" color="secondary" center style={styles.empty}>
        Friends you meet give you these
      </Text>
    );
  const tile = (width - spacing.md * (COLUMNS - 1)) / COLUMNS;
  const friend = open ? FRIENDS[open] : null;
  const awake = !!open && isAwake(state, open);
  const owned = !!friend?.program && !!state.programs[friend.program.catalogKey]?.owned;
  return (
    <>
      <View style={styles.grid}>
        {mine.map((id) => {
          const on = isAwake(state, id);
          const { charm } = FRIENDS[id];
          return (
            <PressableScale
              key={id}
              onPress={() => {
                haptics.light();
                setOpen(id);
                setShown(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={on ? `${charm.name}. ${charm.words}` : `${charm.name}, asleep`}
              style={[styles.tile, { width: tile, backgroundColor: colors.surface.default, borderColor: colors.border.default }]}
            >
              <CharmArt friend={FRIENDS[id]} size={ART} ground={colors.surface.default} asleep={!on} onCard />
              <Text variant="caption" color="secondary" center numberOfLines={2}>
                {on ? charm.words : charm.name}
              </Text>
            </PressableScale>
          );
        })}
      </View>
      <Sheet
        visible={shown}
        onClose={() => setShown(false)}
        onDismissed={() => {
          after.current?.();
          after.current = null;
        }}
      >
        {friend ? (
          <View style={styles.sheet}>
            <CharmArt friend={friend} size={ART * 2} ground={colors.surface.default} asleep={!awake} onCard />
            <View style={styles.words}>
              <Text variant="h1" center>
                {awake ? friend.charm.words : friend.charm.name}
              </Text>
              <Text variant="body" color="secondary" center>
                {awake ? friend.charm.name : `It wakes up on your last day with ${friend.name}`}
              </Text>
            </View>
            {awake || (state.crisis && !owned) ? null : (
              <View style={styles.button}>
                <Button
                  label={owned ? `Go on with ${friend.name}` : `See ${friend.his} program`}
                  rightIcon={icons.forward}
                  onPress={() => {
                    after.current = () => openProgramOf(friend, state.programs[friend.program!.catalogKey]?.packId, "charm");
                    setShown(false);
                  }}
                />
              </View>
            )}
          </View>
        ) : null}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  empty: { paddingTop: spacing["3xl"] },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  tile: { minHeight: 148, alignItems: "center", justifyContent: "space-between", padding: spacing.md, borderRadius: radius.input, borderWidth: StyleSheet.hairlineWidth },
  sheet: { alignItems: "center", gap: spacing["2xl"], paddingVertical: spacing.lg },
  words: { gap: spacing.sm },
  button: { alignSelf: "stretch" },
});
