import { useNavigation } from "@react-navigation/native";
import React, { useRef, useState } from "react";
import type { TextInput } from "react-native";

import type { CrisisResource } from "../../api/crisis";
import { checkWords } from "../../api/moments";
import { Button, ChoiceList, haptics, icons, useTheme } from "../../design-system";
import { track } from "../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import type { DoneStageHandle } from "../Academy/DailyPractice/components/DonePractice/DoneStage";
import { HelplineSheet, MomentSheet } from "./MomentSheet";
import { WordsField } from "./WordsField";
import { useSaving } from "./useSaving";

const HAPPENED = ["I got stuck and stopped", "Someone finished my words", "Someone laughed", "I stayed quiet", "Something else"].map(
  (label) => ({ key: label, label }),
);
const MAX = 160;
const ANSWER_SHOWN_MS = 280;

/**
 * After a bad moment: say to yourself what you would tell a friend. Nothing is
 * kept, on the phone or on the server. The words are shown back in big letters,
 * so they are checked first, and without an answer to that they are not shown.
 */
export default function KindWords() {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const stage = useRef<DoneStageHandle>(null);
  const [step, setStep] = useState<"happened" | "friend" | "self">("happened");
  const [happened, setHappened] = useState<string | null>(null);
  const field = useRef<TextInput>(null);
  const [text, setText] = useState("");
  const [helpline, setHelpline] = useState<CrisisResource | null>(null);
  const { saving, run } = useSaving();
  const sheet = { step, stage, pageColor: colors.category.breathing };

  const show = async () => {
    const result = await run(async () => ({ helpline: await checkWords(text) }));
    if (!result) return;
    if (result.helpline) return setHelpline(result.helpline);
    setStep("self");
  };

  if (helpline) return <HelplineSheet helpline={helpline} pageColor={sheet.pageColor} />;
  if (step === "happened")
    return (
      <MomentSheet {...sheet} onBack={() => navigation.goBack()} title="What happened?">
        <ChoiceList
          options={HAPPENED}
          selected={happened ? [happened] : []}
          onToggle={(key) => {
            setHappened(key);
            void stage.current?.react();
            setTimeout(() => setStep("friend"), ANSWER_SHOWN_MS);
          }}
        />
      </MomentSheet>
    );
  if (step === "friend")
    return (
      <MomentSheet {...sheet} onBack={() => setStep("happened")} title="A friend tells you the same thing. What do you say?">
        <WordsField ref={field} value={text} onChangeText={setText} maxLength={MAX} multiline numberOfLines={3} autoFocus accessibilityLabel="What you say to your friend" />
        <Button label="Done" leftIcon={icons.success} loading={saving} onPress={() => (text.trim() ? void show() : field.current?.focus())} />
      </MomentSheet>
    );
  return (
    <MomentSheet {...sheet} over="Now say it to yourself" title={`\u201C${text.trim()}\u201D`}>
      <Button
        label="Let it go"
        onPress={() => {
          haptics.light();
          track(ANALYTICS_EVENTS.KIND_WORDS_DONE);
          navigation.goBack();
        }}
      />
    </MomentSheet>
  );
}
