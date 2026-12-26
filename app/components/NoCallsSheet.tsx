import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import { getWallet } from "../api";
import { getWeeklyCall, type WeeklyCall } from "../api/weeklyCall";
import { Button } from "../design-system";
import { runIntent } from "../screens/Home/components/IdentityBlock/PriorityCard/intents";
import { PhoneSheet } from "../screens/Home/components/WeekCard/PhoneSheet";
import { WeekSheet } from "../screens/Home/components/WeekCard/WeekSheet";
import { programCallsLine, within } from "../util/functions/callAllowance";

type Answer = { week: WeeklyCall | null } | { line: string };

/**
 * No call left, and what opens the next one. Nothing is for sale here: calls
 * come from the Weekly Call and from programs (founder, 24 Dec 2026).
 */
const NoCallsSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  /** Set for a program's own call. */
  packId?: string;
}> = ({ visible, onClose, packId }) => {
  const navigation = useNavigation<any>();
  const [answer, setAnswer] = useState<Answer | null>(null);
  /** The sheet is a native Modal: go only once it has gone. */
  const practise = useRef(false);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    setAnswer(null);
    const ask: Promise<Answer> = packId
      ? within(getWallet).then((wallet) => ({ line: programCallsLine(wallet, packId) }))
      : within(getWeeklyCall).then((week) => ({ week }));
    void ask.then((next) => !cancelled && setAnswer(next));
    return () => {
      cancelled = true;
    };
  }, [visible, packId]);

  if (!answer) return null;

  const onDismissed = () => {
    if (practise.current) void runIntent("EXPLORE_JUMP_IN", navigation);
    practise.current = false;
  };
  const goPractise = () => {
    practise.current = true;
    onClose();
  };

  if ("line" in answer) {
    return (
      <PhoneSheet
        visible={visible}
        onClose={onClose}
        onDismissed={onDismissed}
        eyebrow="Calls in this program"
        title="No calls left"
        body={answer.line}
      >
        <Button label="Got it" onPress={onClose} />
      </PhoneSheet>
    );
  }
  if (!answer.week) {
    return (
      <PhoneSheet
        visible={visible}
        onClose={onClose}
        onDismissed={onDismissed}
        eyebrow="Your Weekly Call"
        title="No calls left"
        body="Practise this week to open your next call."
      >
        <Button label="Practise now" onPress={goPractise} />
      </PhoneSheet>
    );
  }
  return (
    <WeekSheet
      call={answer.week}
      visible={visible}
      onClose={onClose}
      onDismissed={onDismissed}
      onPractise={goPractise}
      // Open after all: they are on the call screen already.
      onTake={onClose}
      onPickAnother={onClose}
    />
  );
};

export default NoCallsSheet;
