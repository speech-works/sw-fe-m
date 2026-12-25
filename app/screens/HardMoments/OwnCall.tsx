import { useNavigation } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import type { TextInput } from "react-native";

import { getWallet } from "../../api";
import type { CrisisResource } from "../../api/crisis";
import { addMoment, planMoment } from "../../api/moments";
import NoCallsSheet from "../../components/NoCallsSheet";
import { Button, TextLink, icons, useTheme } from "../../design-system";
import { useUserStore } from "../../stores/user";
import { callsLeft, precheckCallAllowance, within } from "../../util/functions/callAllowance";
import { goHome } from "../../util/functions/navigation";
import type { DoneStageHandle } from "../Academy/DailyPractice/components/DonePractice/DoneStage";
import { PlannedDayPicker, defaultPlannedDay, toDayString } from "../Programs/GoalsReport/PlannedDayPicker";
import { HelplineSheet, MomentSheet } from "./MomentSheet";
import { WordsField } from "./WordsField";
import { useSaving } from "./useSaving";
import { MAX_WORDS } from "./words";

/** What the call screen is told about their own call. */
export interface OwnCallParam {
  momentId: string;
  text: string;
}

/** The real call they keep putting off, in their words, and a practice of it. */
export default function OwnCall() {
  const navigation = useNavigation<any>();
  const field = useRef<TextInput>(null);
  const [text, setText] = useState("");
  const [noCalls, setNoCalls] = useState(false);
  const [helpline, setHelpline] = useState<CrisisResource | null>(null);
  const { saving, run } = useSaving();

  const practice = async () => {
    const result = await run(async () => {
      const wallet = await within(getWallet);
      if (precheckCallAllowance({ wallet, role: useUserStore.getState().user?.role }) === "no_calls") return "no_calls" as const;
      return addMoment({ kind: "CALL", callText: text.trim() });
    });
    if (!result) return;
    if (result === "no_calls") return setNoCalls(true);
    if (result.helpline) return setHelpline(result.helpline);
    if (result.moment)
      navigation.replace("OwnCallPhone", { ownCall: { momentId: result.moment.id, text: result.moment.callText ?? text.trim() } });
  };

  if (helpline) return <HelplineSheet helpline={helpline} />;
  return (
    <>
      <MomentSheet step="call" onBack={() => navigation.goBack()} title="Which call do you keep putting off?">
        <WordsField ref={field} value={text} onChangeText={setText} maxLength={MAX_WORDS} accessibilityLabel="Who you call, and why" placeholder="My dentist, to move my visit" />
        <Button label="Practice this call" leftIcon={icons.call} loading={saving} onPress={() => (text.trim() ? void practice() : field.current?.focus())} />
      </MomentSheet>
      <NoCallsSheet visible={noCalls} onClose={() => setNoCalls(false)} />
    </>
  );
}

/** After the practice: the real one. "Practice again" only when a call is left. */
export function RealOne({ ownCall, onAgain }: { ownCall: OwnCallParam; onAgain: () => void }) {
  const { colors } = useTheme();
  const stage = useRef<DoneStageHandle>(null);
  const [step, setStep] = useState<"ready" | "day">("ready");
  const [day, setDay] = useState(defaultPlannedDay);
  const [again, setAgain] = useState(false);
  const [now, setNow] = useState(false);
  const { saving, run } = useSaving();

  useEffect(() => {
    let gone = false;
    void within(getWallet).then((wallet) => !gone && setAgain(!!wallet && callsLeft(wallet) > 0));
    return () => {
      gone = true;
    };
  }, []);

  const plan = async (onDay: string) => {
    if ((await run(() => planMoment(ownCall.momentId, onDay).then(() => true))) === true) goHome();
  };
  const sheet = { step, stage, pageColor: colors.accent.purple };
  if (step === "day")
    return (
      <MomentSheet {...sheet} onBack={() => setStep("ready")} over={ownCall.text} title="Which day?">
        <PlannedDayPicker value={day} onChange={setDay} bare centered />
        <Button label="Save" leftIcon={icons.success} loading={saving} onPress={() => void plan(day)} />
      </MomentSheet>
    );
  return (
    <MomentSheet {...sheet} over={ownCall.text} title="Ready for the real one?">
      <Button
        label="I will call now"
        leftIcon={icons.call}
        loading={saving && now}
        onPress={() => {
          setNow(true);
          void plan(toDayString(new Date()));
        }}
      />
      <Button variant="secondary" label="Pick a day" leftIcon={icons.plannedDay} onPress={() => setStep("day")} />
      {again ? <Button variant="secondary" label="Practice again" leftIcon={icons.skipBack} onPress={onAgain} /> : null}
      <TextLink label="Not now" variant="body" color="secondary" onPress={goHome} />
    </MomentSheet>
  );
}
