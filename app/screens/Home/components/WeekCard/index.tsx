import { useNavigation } from "@react-navigation/native";
import React, { useRef, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import PressableScale from "../../../../components/PressableScale";
import {
  Icon,
  Skeleton,
  Text,
  fonts,
  icons,
  radius,
  size,
  spacing,
  useTheme,
} from "../../../../design-system";
import type { WeeklyCall } from "../../../../api/weeklyCall";
import { weekCardView } from "../../../../util/functions/weekCard";
import { runIntent } from "../IdentityBlock/PriorityCard/intents";
import { CardPhone } from "./PhoneArt";
import { WeekDots } from "./WeekDots";
import { WeekSheet } from "./WeekSheet";

/**
 * Home's left card: the practice week, and the Weekly Call it opens. It has
 * the small card's room only, so the situation, the full rule and the button
 * are in the sheet behind it.
 */
export const WeekCard: React.FC<{
  /** Undefined while loading. */
  call: WeeklyCall | undefined;
  /** The row's shared card chrome. */
  style: StyleProp<ViewStyle>;
}> = ({ call, style }) => {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  // A sheet is a native Modal: go only once it has gone.
  const afterSheet = useRef<(() => void) | null>(null);
  const closeThen = (run: () => void) => {
    afterSheet.current = run;
    setOpen(false);
  };

  const view = call ? weekCardView(call) : null;
  /** Days are counted in dots. Every other state is about the phone. */
  const phone = view !== null && view.kind !== "days";
  const toCall = (params: { scenarioId?: string; pickScenario?: number }) =>
    void runIntent("WEEKLY_CALL", navigation, { ...params, from: "HOME" });

  return (
    <>
      <PressableScale
        onPress={() => setOpen(true)}
        disabled={!view}
        // The phone hops out over the top edge, so nothing here may clip.
        style={[style, phone && styles.unclipped]}
        accessibilityRole="button"
        accessibilityLabel={
          view ? `Weekly Call. ${view.situation ?? ""}. ${view.hero}. ${view.caption}. Opens the details.` : "Weekly Call"
        }
      >
        {phone ? <CardPhone open={view.kind === "open"} cardRadius={radius.card} /> : null}
        <View style={[styles.inner, phone && styles.low]}>
          {phone ? null : (
            <View style={styles.anchor}>
              <Icon name={icons.call} size={size.iconInline} color={colors.text.accent} />
              <Text variant="eyebrow" color="accent" numberOfLines={1}>
                WEEKLY CALL
              </Text>
            </View>
          )}
          {view?.dots ? <WeekDots {...view.dots} /> : null}
          <View style={styles.hero}>
            {view ? (
              <>
                <Text variant="h2" color="primary" numberOfLines={1} style={styles.heroText}>
                  {view.hero}
                </Text>
                <Text variant="caption" color="tertiary" numberOfLines={2}>
                  {view.caption}
                </Text>
              </>
            ) : (
              <>
                <Skeleton width="80%" height={spacing.xl} />
                <Skeleton width="60%" height={spacing.md} />
              </>
            )}
          </View>
        </View>
      </PressableScale>

      {call ? (
        <WeekSheet
          call={call}
          visible={open}
          onClose={() => setOpen(false)}
          onDismissed={() => {
            const run = afterSheet.current;
            afterSheet.current = null;
            run?.();
          }}
          onPractise={() => closeThen(() => void runIntent("EXPLORE_JUMP_IN", navigation))}
          onTake={() => closeThen(() => toCall({ scenarioId: call.situation?.practiceId }))}
          onPickAnother={() =>
            // A new number each time, so a second visit opens the list again.
            closeThen(() => toCall({ scenarioId: call.situation?.practiceId, pickScenario: Date.now() }))
          }
        />
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  inner: { flex: 1, justifyContent: "space-between", gap: spacing.sm },
  low: { justifyContent: "flex-end" },
  unclipped: { overflow: "visible", zIndex: 5 },
  anchor: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  hero: { gap: spacing.xs },
  heroText: { fontFamily: fonts.extrabold, letterSpacing: -0.3 },
});
