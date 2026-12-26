import React from "react";
import { StyleSheet, View } from "react-native";
import { ARC, SPOT, SpotArc } from "../../../../components/SpotArc";
import { Sheet, Text, fonts, icons, spacing } from "../../../../design-system";
import { LitPhone } from "./PhoneArt";

const PHONE = 124;
/** The sheet's handle row and this body's own top padding sit above the days. */
const ABOVE_DAYS = 49;

/** The pop-up about calls: the phone, one short text, and what to do next. */
export const PhoneSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  onDismissed: () => void;
  /** The phone rings. */
  open?: boolean;
  /** Practice days round the phone. None: the phone stands alone. */
  days?: { done: number; needed: number } | null;
  eyebrow: string;
  title: string | null;
  body: string;
  /** The buttons. */
  children: React.ReactNode;
}> = ({ visible, onClose, onDismissed, open = false, days, eyebrow, title, body, children }) => (
  <Sheet
    visible={visible}
    onClose={onClose}
    onDismissed={onDismissed}
    exclusive
    art={
      <View style={[styles.phone, !days && styles.phoneAlone]}>
        <LitPhone size={PHONE} glow={520} open={open} amount={days ? days.done / days.needed : 0} />
      </View>
    }
  >
    <View style={styles.body}>
      {days ? (
        <View style={styles.arc}>
          <SpotArc count={days.needed} done={days.done} icon={icons.check}>
            {(day) => (
              <Text variant="caption" color="secondary" style={styles.bold}>
                {day + 1}
              </Text>
            )}
          </SpotArc>
        </View>
      ) : (
        <View style={styles.alone} />
      )}
      <View style={styles.words}>
        <Text variant="eyebrow" color="accent">
          {eyebrow.toUpperCase()}
        </Text>
        {title ? (
          <Text variant="h1" center>
            {title}
          </Text>
        ) : null}
        <Text variant="body" color="secondary" center>
          {body}
        </Text>
      </View>
      <View style={styles.actions}>{children}</View>
    </View>
  </Sheet>
);

const styles = StyleSheet.create({
  body: { gap: spacing["2xl"], paddingVertical: spacing.lg },
  bold: { fontFamily: fonts.bold },
  // Room for the phone under the days.
  arc: { alignSelf: "center", height: ARC + SPOT / 2 + PHONE / 2 },
  // The phone's middle sits on the arc's own centre.
  phone: { position: "absolute", alignSelf: "center", top: ABOVE_DAYS + ARC + SPOT / 2 - PHONE / 2 },
  // No days: the phone stands at the top by itself.
  phoneAlone: { top: ABOVE_DAYS },
  alone: { height: PHONE },
  words: { alignItems: "center", gap: spacing.sm },
  actions: { gap: spacing.md },
});
