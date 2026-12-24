import React, { forwardRef, useImperativeHandle, useState } from "react";
import { StyleSheet, View } from "react-native";
import { updateUserById } from "../../../api";
import { useUserStore } from "../../../stores/user";
import {
  size,
  useTheme,
  spacing,
  radius,
  Icon,
  icons,
  TextField,
  SectionHeader,
  Text,
  OnCard,
} from "../../../design-system";

/** Imperative handle so the Sheet header's Save button can commit the form. */
export interface EditProfileHandle {
  save: () => void;
}

interface EditProfileProps {
  onSave: () => void;
}

const EditProfile = forwardRef<EditProfileHandle, EditProfileProps>(
  ({ onSave }, ref) => {
    const { colors } = useTheme();
    const { user, setUser } = useUserStore();

    const [name, setName] = useState(user?.name || "");
    const [bio, setBio] = useState(user?.bio || "");
    const [phoneNumber, setPhoneNumber] = useState(user?.phoneNumber || "");
    const [socialLinks, setSocialLinks] = useState({
      facebook: user?.links?.social?.facebook || "",
      instagram: user?.links?.social?.instagram || "",
      whatsapp: user?.links?.social?.whatsapp || "",
    });
    const [saving, setSaving] = useState(false);
    // Surfaced inline (not via the global OutcomeModal): the success toast is a
    // second native Modal, and showing it while this sheet's Modal is still open
    // stacks two native modals on iOS — which wedges all touch handling app-wide.
    // Success is reported up to the parent, which closes the sheet THEN shows it.
    const [error, setError] = useState<string | null>(null);

    const handleSave = async () => {
      if (!user || saving) return;
      setSaving(true);
      setError(null);
      try {
        await updateUserById(user.id, {
          name,
          bio,
          phoneNumber,
          links: {
            social: {
              facebook: socialLinks.facebook,
              instagram: socialLinks.instagram,
              whatsapp: socialLinks.whatsapp,
            },
          },
        });
        setUser({
          ...user,
          name,
          bio,
          phoneNumber,
          links: {
            social: {
              facebook: socialLinks.facebook,
              instagram: socialLinks.instagram,
              whatsapp: socialLinks.whatsapp,
            },
          },
        });
        onSave();
      } catch (err) {
        setError("Could not update profile. Please try again.");
        console.error(err);
      } finally {
        setSaving(false);
      }
    };

    useImperativeHandle(ref, () => ({ save: handleSave }), [
      name,
      bio,
      phoneNumber,
      socialLinks,
      user,
      saving,
    ]);

    const socialRow = (
      icon: React.ReactNode,
      value: string,
      placeholder: string,
      onChangeText: (t: string) => void,
    ) => (
      <View style={styles.socialRow}>
        <View style={[styles.socialIcon, { backgroundColor: colors.surface.controlOnPage }]}>
          {icon}
        </View>
        <View style={styles.flex1}>
          <TextField
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            autoCapitalize="none"
          />
        </View>
      </View>
    );

    return (
      <View style={styles.root}>
        {error ? (
          <Text variant="bodySm" color={colors.feedback.dangerText}>
            {error}
          </Text>
        ) : null}

        {/* Personal Details */}
        <View style={[styles.card, { backgroundColor: colors.surface.nestedCard }]}>
          <OnCard value={false}><SectionHeader icon="user" title="Personal Details" /></OnCard>
          <View style={styles.inputGroup}>
            <TextField
              label="Full Name"
              value={name}
              onChangeText={setName}
              placeholder="Enter your name"
            />
            <TextField
              label="Bio"
              value={bio}
              onChangeText={setBio}
              placeholder="Tell us a bit about yourself..."
              multiline
              numberOfLines={4}
            />
            <TextField
              label="Phone Number"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              placeholder="+91-XXXXXX"
              keyboardType="phone-pad"
            />
          </View>
        </View>

        {/* Social Links */}
        <View style={[styles.card, { backgroundColor: colors.surface.nestedCard }]}>
          <OnCard value={false}><SectionHeader icon="share-2" title="Social Links" /></OnCard>
          <View style={styles.inputGroup}>
            {socialRow(
              <Icon name={icons.socialFacebook} size={size.iconSm} color={colors.text.primary} />,
              socialLinks.facebook,
              "Facebook Profile URL",
              (t) => setSocialLinks((prev) => ({ ...prev, facebook: t })),
            )}
            {socialRow(
              <Icon name={icons.socialInstagram} size={size.iconSm} color={colors.text.primary} />,
              socialLinks.instagram,
              "Instagram Profile URL",
              (t) => setSocialLinks((prev) => ({ ...prev, instagram: t })),
            )}
            {socialRow(
              // brand-exception: WhatsApp has no DS/Lucide glyph
              <Icon name={icons.socialWhatsapp} size={size.iconSm} color={colors.text.primary} />,
              socialLinks.whatsapp,
              "WhatsApp Number / URL",
              (t) => setSocialLinks((prev) => ({ ...prev, whatsapp: t })),
            )}
          </View>
        </View>
      </View>
    );
  },
);

EditProfile.displayName = "EditProfile";

export default EditProfile;

const styles = StyleSheet.create({
  root: {
    width: "100%",
    gap: spacing.xl,
  },
  card: {
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.xl,
  },
  inputGroup: {
    gap: spacing.lg,
  },
  socialRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  socialIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  flex1: {
    flex: 1,
  },
});
