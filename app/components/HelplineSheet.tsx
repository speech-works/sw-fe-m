import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { crisisActionLabel, crisisActionUrl, type CrisisResource } from "../api/crisis";
import { Button, Icon, Sheet, Text, TextLink, icons, size, spacing, useTheme } from "../design-system";
import { helplineLine } from "../util/functions/callEnding";

interface Props {
  resource: CrisisResource | null;
  visible: boolean;
  onClose: () => void;
  /** The sheet has fully gone. */
  onDismissed: () => void;
}

const open = (url: string) => void Linking.openURL(url).catch(() => {});

/** The helpline during a call. The look of Community's helpline sheet. */
export const HelplineSheet: React.FC<Props> = ({ resource, visible, onClose, onDismissed }) => {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} onDismissed={onDismissed}>
      {resource ? (
        <View style={styles.body}>
          <Icon name={icons.heart} size={size.iconXl} color={colors.text.accent} />
          <Text variant="h2" center>You don&apos;t have to carry this alone</Text>
          <Text variant="bodySm" color="secondary" center>{helplineLine(resource)}</Text>
          <View style={styles.action}>
            <Button
              label={crisisActionLabel(resource)}
              leftIcon={resource.phone ? "phone" : undefined}
              fullWidth={false}
              onPress={() => open(crisisActionUrl(resource))}
            />
          </View>
          {/* The helpline is someone to talk to; this is for immediate danger. */}
          {resource.emergencyNumber ? (
            <TextLink
              label={`In danger now? Call ${resource.emergencyNumber}`}
              onPress={() => open(`tel:${resource.emergencyNumber}`)}
            />
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
};

const styles = StyleSheet.create({
  body: { alignItems: "center", gap: spacing.md, paddingVertical: spacing.md },
  action: { marginTop: spacing.sm },
});
