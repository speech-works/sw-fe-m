import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useRef } from "react";
import { AccessibilityInfo, KeyboardAvoidingView, Platform, StatusBar, StyleSheet, View } from "react-native";

import { crisisActionLabel, crisisActionUrl, type CrisisResource } from "../../api/crisis";
import ScreenView from "../../components/ScreenView";
import { Button, IconButton, Text, TextLink, icons, spacing, useTheme } from "../../design-system";
import { handleLinkPress } from "../../util/functions/externalLinks";
import { DoneStage, type DoneStageHandle } from "../Academy/DailyPractice/components/DonePractice/DoneStage";
import { StepBox } from "../Academy/DailyPractice/components/DonePractice/StepBox";

/** Room for the longest list and for the keyboard, so the avatar keeps one size through every step. */
const PIP_MAX = 200;

interface Props {
  /** Changes with each question: the sheet moves to its new height. */
  step: string;
  title: string;
  /** A quiet line over the title. */
  over?: string;
  /** A quiet line under it. */
  under?: string;
  pageColor?: string;
  stage?: React.Ref<DoneStageHandle>;
  /** Left out: no way back from here, the buttons are the way on. */
  onBack?: () => void;
  children: React.ReactNode;
}

/** One question of a hard moment, on the same page as the end of a practice. */
export function MomentSheet({ step, title, over, under, pageColor, stage, onBack, children }: Props) {
  const { colors } = useTheme();
  const page = pageColor ?? colors.action.primary;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else AccessibilityInfo.announceForAccessibility([over, title, under].filter(Boolean).join(". "));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  return (
    <ScreenView style={styles.screen}>
      <StatusBar barStyle="dark-content" backgroundColor={page} />
      <KeyboardAvoidingView style={[styles.fill, { backgroundColor: colors.surface.elevated }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <DoneStage
          ref={stage}
          pageColor={page}
          pipMax={PIP_MAX}
          topInCorner
          top={
            onBack ? (
              <View style={styles.back}>
                <IconButton name={icons.back} onPress={onBack} accessibilityLabel="Go back" />
              </View>
            ) : undefined
          }
        >
          <StepBox step={step}>
            <View style={styles.words}>
              {over ? (
                <Text variant="body" color="secondary" center>
                  {over}
                </Text>
              ) : null}
              <Text variant="h1" center accessibilityRole="header">
                {title}
              </Text>
              {under ? (
                <Text variant="body" color="secondary" center>
                  {under}
                </Text>
              ) : null}
            </View>
            <View style={styles.actions}>{children}</View>
          </StepBox>
        </DoneStage>
      </KeyboardAvoidingView>
    </ScreenView>
  );
}

/** Their words point to danger: a person to call, and nothing else on the page. */
export function HelplineSheet({ helpline, pageColor }: { helpline: CrisisResource; pageColor?: string }) {
  const navigation = useNavigation<any>();
  return (
    <MomentSheet step="helpline" pageColor={pageColor} over="Crisis helpline" title="You do not have to carry this alone" under={`${helpline.helplineName}. ${helpline.description}`}>
      <Button label={crisisActionLabel(helpline)} leftIcon="phone" onPress={() => handleLinkPress(crisisActionUrl(helpline))} />
      <TextLink label="Close" variant="body" color="secondary" onPress={() => navigation.goBack()} />
    </MomentSheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 },
  fill: { flex: 1 },
  back: { padding: spacing.lg },
  words: { gap: spacing.sm },
  actions: { gap: spacing.md },
});
