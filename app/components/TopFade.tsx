import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Gradient, spacing, useTheme, withAlpha, zIndex } from "../design-system";

/** On a page that scrolls up to the top edge: the content fades out before it reaches the clock. */
export const TopFade: React.FC = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const page = colors.background.canvas;
  return (
    <View pointerEvents="none" style={styles.fade}>
      <View style={{ height: insets.top, backgroundColor: page }} />
      <Gradient
        colors={[page, withAlpha(page, 0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.edge}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  fade: { position: "absolute", top: 0, left: 0, right: 0, zIndex: zIndex.sticky },
  edge: { height: spacing.xl },
});
