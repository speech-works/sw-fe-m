import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { getWallet } from "../api";
import { PAYMENTS_ENABLED } from "../constants/features";
import { size, Text, Icon, icons, useTheme, spacing, radius } from "../design-system";
import { callsLeft } from "../util/functions/callAllowance";

interface WalletChipProps {
  /** Bump this (e.g. a counter) to force a re-fetch — same pattern as Home's `refreshKey`. */
  refreshKey?: number | string;
  /** Inside a program: its own calls count, and the Weekly Call does not. */
  packId?: string;
}

/** Small pill with the calls that can start here. Nothing until the first answer. */
const WalletChip: React.FC<WalletChipProps> = ({ refreshKey, packId }) => {
  const { colors } = useTheme();
  const [calls, setCalls] = useState<number | null>(null);

  const fetchCalls = useCallback(() => {
    if (!PAYMENTS_ENABLED) return;
    getWallet()
      .then((wallet) => setCalls(callsLeft(wallet, packId)))
      .catch((error) => console.error("[WalletChip] Failed to fetch wallet:", error));
  }, [packId]);

  useEffect(() => {
    fetchCalls();
  }, [fetchCalls, refreshKey]);

  if (!PAYMENTS_ENABLED || calls === null) return null;

  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: colors.surface.controlOnPage },
      ]}
    >
      <Icon name={icons.call} size={size.iconXs} color={colors.text.primary} />
      <Text variant="caption" maxFontSizeMultiplier={1.3}>
        {calls === 1 ? "1 call" : `${calls} calls`}
      </Text>
    </View>
  );
};

export default WalletChip;

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
});
