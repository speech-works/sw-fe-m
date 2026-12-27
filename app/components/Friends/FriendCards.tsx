import { useFocusEffect } from "@react-navigation/native";
import React, { useCallback, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";

import { FRIENDS, type Friend } from "../../friends/friends";
import { isReady, nextBeat, offerOnHome, opensOn, taskRows, wakeDue } from "../../friends/game";
import { Button, Carousel, Icon, Text, icons, mix, radius, size, space, spacing, useTheme } from "../../design-system";
import { useFriendsStore, useHardDay } from "../../stores/friends";
import { KitAvatarStill } from "../KitAvatar/KitAvatarStill";
import PressableScale from "../PressableScale";
import { SoftLayers } from "../SoftLayers";
import { Shade, TASK_TEXT, openFriend, openProgramOf, openTask } from "./pieces";

const HEIGHT = 244;
const FACE = 196;
const TICK = 22;

/** "Thursday". A full week away is "next Thursday", because today is one too. */
const dayName = (at: number, now: number) => {
  const day = new Date(at).toLocaleDateString("en-US", { weekday: "long" });
  return new Date(now).getDay() === new Date(at).getDay() ? `next ${day}` : day;
};

function Card({ friend, shade, eyebrow, title, sub, children }: { friend: Friend; shade?: boolean; eyebrow: string; title: string; sub?: string; children: React.ReactNode }) {
  const { colors, scheme } = useTheme();
  const width = useWindowDimensions().width - space.screenX * 2;
  const [w, setW] = useState(width);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[styles.card, { backgroundColor: colors.surface.elevated }]}>
      <SoftLayers x={w - 74} y={156} />
      <View style={styles.face}>
        {shade ? <Shade look={friend.look} size={FACE} color={scheme === "light" ? mix(colors.accent.info, colors.text.onInverse, 0.3) : mix(colors.background.canvas, colors.accent.info, 0.16)} /> : <KitAvatarStill manifest={friend.look} size={FACE} variant="edge" />}
      </View>
      <View style={styles.inside}>
        <View style={styles.words}>
          <Text variant="eyebrow" color="accent">
            {eyebrow}
          </Text>
          <Text variant="h2">{title}</Text>
          {sub ? (
            <Text variant="bodySm" color="secondary">
              {sub}
            </Text>
          ) : null}
        </View>
        {children}
      </View>
    </View>
  );
}

/** "Who is next?" on Home: the small tasks, someone at the door, and the friend you met last. */
export function FriendCards() {
  const { colors } = useTheme();
  const state = useFriendsStore();
  const hardDay = useHardDay();
  const { on, synced, sync } = state;
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      void sync();
    }, [sync]),
  );
  if (!on || !synced) return null;

  const cards: { key: string; card: React.ReactNode }[] = [];
  const wake = wakeDue(state);
  if (wake) {
    const friend = FRIENDS[wake];
    cards.push({
      key: "wake",
      card: (
        <Card friend={friend} eyebrow="A CHARM" title={`${friend.charm.name} woke up`}>
          <View style={styles.button}>
            <Button label="See it" onPress={() => openFriend({ wake })} />
          </View>
        </Card>
      ),
    });
  }

  const beat = nextBeat(state, now);
  if (beat) {
    const friend = FRIENDS[beat.friend];
    const opens = opensOn(state, beat, now);
    const rows = taskRows(state, beat, hardDay);
    const waiting = opens && rows.every((r) => r.done);
    const ready = isReady(state, beat, now);
    cards.push({
      key: beat.key,
      card: (
        <Card
          friend={friend}
          shade={beat.meeting}
          eyebrow={beat.meeting ? "NEXT TO MEET" : friend.name.toUpperCase()}
          title={ready ? (beat.meeting ? "Someone is here" : `${friend.name} is back`) : beat.meeting ? "Who is it?" : `${friend.name} is coming back`}
          sub={waiting ? (beat.meeting ? `Meet them ${dayName(opens, now)}` : `See ${friend.his === "his" ? "him" : "her"} ${dayName(opens, now)}`) : undefined}
        >
          {ready ? (
            <View style={styles.button}>
              <Button label="Say hi" onPress={() => openFriend()} />
            </View>
          ) : (
            <View>
              {rows.map((row, i) => {
                const text = row.kind ? TASK_TEXT[row.kind] : row.done ? "Practice done" : "Do one practice";
                return (
                  <PressableScale
                    key={`${row.kind}${i}`}
                    disabled={row.done}
                    onPress={() => openTask(row.kind)}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: row.done, checked: row.done }}
                    accessibilityLabel={text}
                    style={styles.row}
                  >
                    <View style={[styles.tick, { backgroundColor: row.done ? colors.action.primary : colors.surface.controlOnCard, borderColor: row.done ? colors.action.primary : colors.border.strong }]}>
                      {row.done ? <Icon name={icons.success} size={size.iconInline} color={colors.action.onPrimary} /> : null}
                    </View>
                    <Text variant="bodySm" color={row.done ? "secondary" : "primary"} style={styles.task}>
                      {text}
                    </Text>
                  </PressableScale>
                );
              })}
            </View>
          )}
        </Card>
      ),
    });
  }

  // It stays until the next person comes. Only a crisis takes it away, as everywhere else.
  const offer = state.crisis ? null : offerOnHome(state);
  if (offer) {
    cards.push({
      key: `offer-${offer.id}`,
      card: (
        <Card friend={offer} eyebrow={offer.name.toUpperCase()} title={`Keep going with ${offer.name}`} sub={`${offer.program!.days} days`}>
          <View style={styles.button}>
            <Button label={`See ${offer.his} program`} onPress={() => openProgramOf(offer, state.programs[offer.program!.catalogKey]?.packId, "home")} />
          </View>
        </Card>
      ),
    });
  }
  if (!cards.length) return null;
  return <Carousel data={cards} keyExtractor={(c) => c.key} bleedRight={space.screenX} renderItem={({ item }) => item.card} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, overflow: "hidden", minHeight: HEIGHT },
  face: { position: "absolute", bottom: 0, right: -34 },
  inside: { width: "68%", flex: 1, padding: spacing["2xl"], paddingRight: 0, justifyContent: "space-between", gap: spacing.md },
  words: { gap: spacing.xs },
  button: { alignSelf: "flex-start" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 40 },
  tick: { width: TICK, height: TICK, borderRadius: TICK / 2, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center" },
  task: { flex: 1 },
});
