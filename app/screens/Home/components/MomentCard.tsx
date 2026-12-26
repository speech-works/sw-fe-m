import { useNavigation } from "@react-navigation/native";
import React from "react";
import { StyleSheet, View } from "react-native";

import type { HomeMoment } from "../../../api/moments";
import { Button, Text, radius, spacing, useTheme } from "../../../design-system";
import { fearText, momentName, nearLine } from "../../HardMoments/words";

/**
 * A hard moment that is near, or one to ask about. The day before, it says what
 * happened last time with the same fear. A fear that did come true is not
 * repeated here, only that they went anyway (founder, 25 Dec 2026).
 */
export function MomentCard({ home }: { home: HomeMoment }) {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const { ask, near } = home;
  const card = [styles.card, { backgroundColor: colors.surface.default }];
  if (ask)
    return (
      <View style={card}>
        <View style={styles.pair}>
          <Text variant="body" color="secondary" numberOfLines={2}>
            {momentName(ask)}
          </Text>
          <Text variant="h1">How did it go?</Text>
        </View>
        <Button label="Tell us" onPress={() => navigation.navigate("WhatHappened", { moment: ask })} />
      </View>
    );
  if (!near) return null;
  return (
    <View style={card}>
      <Text variant="eyebrow" color="accent">
        {nearLine(near, near.isToday)}
      </Text>
      {near.lastTime === "DID_NOT_HAPPEN" ? (
        <>
          <View style={styles.pair}>
            <Text variant="body" color="secondary">
              You feared
            </Text>
            <Text variant="h3" color="secondary">
              {fearText(near)}
            </Text>
          </View>
          <View style={styles.pair}>
            <Text variant="body" color="secondary">
              Last time
            </Text>
            <Text variant="h1">It did not happen.</Text>
          </View>
        </>
      ) : near.lastTime === "WENT_ANYWAY" ? (
        <View style={styles.pair}>
          <Text variant="body" color="secondary">
            Last time
          </Text>
          <Text variant="h1">You went anyway.</Text>
        </View>
      ) : (
        <View style={styles.pair}>
          <Text variant="h1">{near.callText ?? "We are with you."}</Text>
          <Text variant="body" color="secondary">
            Tell us after how it went.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, padding: spacing.lg, gap: spacing.lg },
  pair: { gap: spacing.xs },
});
