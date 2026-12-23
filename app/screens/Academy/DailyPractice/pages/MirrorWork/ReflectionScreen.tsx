// Scheme-locked dark — camera surface (wrapped in ForceDark at the navigator).
// Hardcoded HUD/chrome colors here are intentional; do not theme-migrate them.
import React, { useState } from 'react';
import { makeStyles, useTheme, spacing, size, radius } from "../../../../../design-system";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useConfirmOnExit } from '../../../../../hooks/useConfirmOnExit';
import { wasMirrorWorkCompleted } from './util/mirrorCompletionGuard';

export const ReflectionScreen: React.FC = () => {
  const { colors } = useTheme();
  const styles = useStyles();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const {
    scores, promptsAttempted, nudgeMode, sessionDurationSeconds,
    signalCounts, practiceActivityId, weightTableVersion, packContext, dayCopy,
  } = route.params || {};

  // In a program the day asks its own question, so it replaces the standard
  // heading, and the standard line under it (which asks a different
  // question) is left out. Explore is unchanged.
  const dayQuestion: string | undefined = dayCopy?.completionPrompt?.trim() || undefined;
  const dayPlaceholder: string | undefined =
    dayCopy?.completionPlaceholder?.trim() || undefined;

  const [reflectionText, setReflectionText] = useState('');

  const handleContinue = () => {
    navigation.navigate('MirrorWorkSummary', {
      scores,
      promptsAttempted,
      nudgeMode,
      sessionDurationSeconds,
      signalCounts,
      reflectionText,
      practiceActivityId,
      weightTableVersion,
      packContext,
    });
  };

  // Confirm-on-exit: leaving here without finishing prompts to save (continue to
  // the summary) or discard. Skips once the activity has been completed (read
  // live via the getter — the module flag does not re-render this screen).
  const { exitSheet } = useConfirmOnExit({
    navigation,
    activityId: practiceActivityId,
    isCompleted: () => wasMirrorWorkCompleted(practiceActivityId),
    onSave: handleContinue,
    // What they wrote is worth keeping, however short the session was.
    work: reflectionText.trim() ? { name: 'reflection', done: true } : undefined,
    family: 'Cognitive',
    packContext,
  });

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={handleContinue}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Icon name="close" size={size.icon} color={colors.text.secondary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.iconCircle}>
            <Icon name="pencil-outline" size={size.iconLg} color={colors.text.accent} />
          </View>

          {dayQuestion ? (
            <Text style={[styles.title, styles.dayQuestion]}>{dayQuestion}</Text>
          ) : (
            <>
              <Text style={styles.title}>What did you notice?</Text>
              <Text style={styles.subtitle}>
                Noticing a pattern is the first step to having a choice about it. Write down anything that surprised you.
              </Text>
            </>
          )}

          <TextInput
            style={styles.textInput}
            multiline
            placeholder={dayPlaceholder || "I didn't realize my jaw was doing that…"}
            placeholderTextColor={colors.text.tertiary}
            value={reflectionText}
            onChangeText={setReflectionText}
            autoFocus
            textAlignVertical="top"
          />

          <Text style={styles.helperText}>
            This stays private. No one else sees what you write.
          </Text>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <TouchableOpacity
            style={[styles.primaryButton, !reflectionText.trim() && styles.primaryButtonMuted]}
            onPress={handleContinue}
          >
            <Text style={styles.primaryButtonText}>
              {reflectionText.trim() ? 'Continue' : 'Skip'}
            </Text>
            <Icon name="arrow-forward" size={size.iconSm} color={colors.text.primary} style={styles.buttonIcon} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {exitSheet}
    </View>
  );
};

const useStyles = makeStyles((c) => ({
  screen: {
    flex: 1,
    backgroundColor: c.background.canvas,
  },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: 8,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: c.surface.default,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border.hairline,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 32,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: c.action.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: c.text.primary,
    letterSpacing: -0.7,
    lineHeight: 38,
    marginBottom: 12,
  },
  // The day's question is a full sentence, so it is set smaller than the
  // three-word standard heading and carries the heading's bottom space.
  dayQuestion: {
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.4,
    marginBottom: 28,
  },
  subtitle: {
    fontSize: 16,
    color: c.text.secondary,
    lineHeight: 24,
    marginBottom: 28,
  },
  textInput: {
    backgroundColor: c.surface.default,
    borderRadius: radius.chip,
    padding: 20,
    fontSize: 17,
    lineHeight: 24,
    color: c.text.primary,
    minHeight: 180,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border.hairline,
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  helperText: {
    fontSize: 13,
    color: c.text.tertiary,
    textAlign: 'center',
    marginTop: 16,
    fontStyle: 'italic',
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: c.border.hairline,
    backgroundColor: c.surface.default,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.action.primary,
    paddingVertical: 16,
    borderRadius: radius.full,
    shadowColor: c.action.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 6,
  },
  primaryButtonMuted: {
    backgroundColor: c.text.tertiary,
    shadowOpacity: 0.15,
  },
  primaryButtonText: {
    color: c.text.primary,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  buttonIcon: {
    marginLeft: 8,
  },
}));
