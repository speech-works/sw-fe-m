import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { getWallet } from "../api";
import { PAYMENTS_ENABLED } from "../constants/features";
import { size, Text, Icon, icons, useTheme, spacing, radius } from "../design-system";

interface WalletChipProps {
  /** Bump this (e.g. a counter) to force a re-fetch — same pattern as Home's `refreshKey`. */
  refreshKey?: number | string;
  /** Count an open Weekly Call too. Not in a program: it never runs those. */
  withWeeklyCall?: boolean;
}

/**
 * Small pill showing the user's remaining call-credit balance
 * (SPEECHWORKS-STRATEGY.md §6.2). Renders nothing while payments are off or
 * before the first fetch resolves — this is a "nice to know", never a
 * loading spinner blocking the screen.
 */
const WalletChip: React.FC<WalletChipProps> = ({ refreshKey, withWeeklyCall = false }) => {
  const { colors } = useTheme();
  const [balance, setBalance] = useState<number | null>(null);

  // Deliberately gated on PAYMENTS_ENABLED and NOT on purchasesAvailable():
  // this displays credits the user already OWNS, and the backend grants those
  // independently of the store (signup bonus, membership refresh). On a build
  // with no RevenueCat key for this platform we still can't sell — but hiding
  // a real balance the user holds would be lying to them in the other
  // direction. The question here is "is the credits economy on?", not "can we
  // charge?".
  const fetchBalance = useCallback(() => {
    if (!PAYMENTS_ENABLED) return;
    getWallet()
      .then((wallet) =>
        setBalance(wallet.balance + (withWeeklyCall && wallet.freeCallAvailable ? 1 : 0)),
      )
      .catch((error) => console.error("[WalletChip] Failed to fetch wallet:", error));
  }, [withWeeklyCall]);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance, refreshKey]);

  if (!PAYMENTS_ENABLED || balance === null) return null;

  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: colors.surface.controlOnPage },
      ]}
    >
      <Icon name={icons.call} size={size.iconXs} color={colors.text.primary} />
      <Text variant="caption" maxFontSizeMultiplier={1.3}>
        {balance === 1 ? "1 call" : `${balance} calls`}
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
