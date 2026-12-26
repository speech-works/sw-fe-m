import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Sheet, Text, spacing } from "../design-system";

interface IRLConfirmationModalProps {
  /**
   * Whether the modal is currently visible.
   */
  visible: boolean;
  /**
   * Function to be called when the user wants to dismiss or cancel.
   */
  onClose: () => void;
  /**
   * Function to be called when the user confirms they've done the activity IRL.
   */
  onConfirm: () => void;
}

/**
 * One short question before the reflection. Trying is enough, so there is only
 * one yes: nobody has to work out if an unfinished try counts.
 */
const IRLConfirmationModal: React.FC<IRLConfirmationModalProps> = ({
  visible,
  onClose,
  onConfirm,
}) => (
  <Sheet visible={visible} onClose={onClose}>
    <View style={styles.body}>
      <Text variant="h2" center>
        Did you try it?
      </Text>
      <View style={styles.buttons}>
        <Button label="Yes" onPress={onConfirm} />
        <Button label="Not yet" variant="secondary" onPress={onClose} />
      </View>
    </View>
  </Sheet>
);

const styles = StyleSheet.create({
  body: { gap: spacing["2xl"], paddingVertical: spacing.lg },
  buttons: { gap: spacing.md },
});

export default IRLConfirmationModal;
