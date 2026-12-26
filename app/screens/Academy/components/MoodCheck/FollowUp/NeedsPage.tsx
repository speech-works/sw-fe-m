import React from "react";
import { StyleSheet, View } from "react-native";

import type { PracticeSuggestion } from "../../../../../api/recommendations/types";
import SyncLoader from "../../../../../components/SyncLoader";
import { ChoiceList, spacing } from "../../../../../design-system";
import { MomentSheet } from "../../../../HardMoments/MomentSheet";
import { needRows } from "./needs";

const NOTHING = "nothing";
/** Shown when no activity could be loaded, so the page is never empty. */
const BREATHE = "breathe";

interface Props {
  pageColor: string;
  loading: boolean;
  suggestions: PracticeSuggestion[];
  onPick: (suggestion: PracticeSuggestion) => void;
  onBreathe: () => void;
  onLeave: () => void;
}

/** After a sad or angry note: what they need first, the activity under it (founder, 2026-12-25). */
export function NeedsPage({ pageColor, loading, suggestions, onPick, onBreathe, onLeave }: Props) {
  const rows = suggestions.length > 0 ? needRows(suggestions) : [{ key: BREATHE, label: "To slow down", hint: "Breathe for 3 minutes" }];
  const pick = (key: string) => {
    if (key === NOTHING) return onLeave();
    if (key === BREATHE) return onBreathe();
    const found = suggestions.find((s) => s.id === key);
    if (found) onPick(found);
  };
  return (
    <MomentSheet step={loading ? "loading" : "needs"} title="What do you need now?" pageColor={pageColor} onBack={onLeave}>
      {loading ? (
        <View style={styles.loading}>
          <SyncLoader />
        </View>
      ) : (
        <ChoiceList selected={[]} onToggle={pick} options={[...rows, { key: NOTHING, label: "Nothing, thanks" }]} />
      )}
    </MomentSheet>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: "center", paddingVertical: spacing["2xl"] },
});
