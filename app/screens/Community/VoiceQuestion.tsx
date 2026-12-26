import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { START_KEYS, VOICE_OPTIONS } from "../../constants/startQuestions";
import { ChoiceList, Sheet, Text, spacing } from "../../design-system";
import { useStartAskedStore } from "../../stores/startAsked";
import { sendLateAnswers } from "../../util/functions/sendLateAnswers";

/** They see where they are before we ask. */
const LOOK_FIRST_MS = 600;
/** The picked row is seen before the sheet goes. */
const ANSWER_SHOWN_MS = 280;

/**
 * Asked once, the first time Community opens. "Too hard right now" keeps
 * Community off Home until they have done a few calls (the server decides).
 * Pulling the sheet down is an answer too: we do not ask again.
 */
export const VoiceQuestion: React.FC<{ ready: boolean }> = ({ ready }) => {
  const isFocused = useIsFocused();
  const asked = useStartAskedStore((s) => s.voice);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const due = ready && isFocused && !asked;

  useEffect(() => {
    if (!due) return;
    const t = setTimeout(() => {
      if (!useStartAskedStore.persist.hasHydrated() || useStartAskedStore.getState().voice) return;
      setOpen(true);
    }, LOOK_FIRST_MS);
    return () => clearTimeout(t);
  }, [due]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const close = () => {
    useStartAskedStore.getState().markAsked("voice");
    setOpen(false);
  };
  const pick = (key: string) => {
    if (picked) return;
    setPicked(key);
    useStartAskedStore.getState().keepUnsent(START_KEYS.VOICE, key);
    void sendLateAnswers();
    timer.current = setTimeout(close, ANSWER_SHOWN_MS);
  };

  return (
    <Sheet visible={open && isFocused} onClose={close} exclusive>
      <View style={styles.body}>
        <Text variant="h2" color="primary" center accessibilityRole="header">
          Talking by voice with other people who stutter feels...
        </Text>
        <ChoiceList options={VOICE_OPTIONS} selected={picked ? [picked] : []} onToggle={pick} />
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({ body: { gap: spacing["2xl"] } });
