import { useNavigation } from "@react-navigation/native";
import React, { useRef, useState } from "react";
import type { TextInput } from "react-native";

import type { CrisisResource } from "../../api/crisis";
import { addMoment, type MomentFear, type MomentKind } from "../../api/moments";
import { Button, ChoiceList, icons } from "../../design-system";
import { track } from "../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import { PlannedDayPicker, daysUntil, defaultPlannedDay } from "../Programs/GoalsReport/PlannedDayPicker";
import { formatPlannedDay } from "../Programs/GoalsReport/labels";
import type { DoneStageHandle } from "../Academy/DailyPractice/components/DonePractice/DoneStage";
import { InterviewLead } from "../../components/Friends/FriendLeads";
import { HelplineSheet, MomentSheet } from "./MomentSheet";
import { WordsField } from "./WordsField";
import { useSaving } from "./useSaving";
import { FEARS, KINDS, MAX_WORDS, momentName } from "./words";

type Step = "kind" | "day" | "fear" | "own" | "saved";
const BEFORE: Partial<Record<Step, Step>> = { day: "kind", fear: "day", own: "fear" };
/** The tapped answer stays in view for a moment. */
const ANSWER_SHOWN_MS = 280;

/** Before a hard moment: what it is, which day, and what they fear. Afterwards Home asks what really happened. */
export default function ComingUp() {
  const navigation = useNavigation<any>();
  const stage = useRef<DoneStageHandle>(null);
  const [step, setStep] = useState<Step>("kind");
  const [kind, setKind] = useState<MomentKind | null>(null);
  const [day, setDay] = useState(defaultPlannedDay);
  const [fear, setFear] = useState<MomentFear | null>(null);
  const field = useRef<TextInput>(null);
  const [own, setOwn] = useState("");
  const [helpline, setHelpline] = useState<CrisisResource | null>(null);
  const { saving, run } = useSaving();

  const save = async (picked: MomentFear) => {
    if (!kind) return;
    const result = await run(() =>
      addMoment({ kind, onDay: day, fear: picked, ...(picked === "OWN" ? { fearText: own.trim() } : {}) }),
    );
    if (!result) return;
    if (result.helpline) return setHelpline(result.helpline);
    track(ANALYTICS_EVENTS.HARD_MOMENT_ADDED, { kind });
    setStep("saved");
  };

  const pickKind = (key: string) => {
    setKind(key as MomentKind);
    void stage.current?.react();
    setTimeout(() => setStep("day"), ANSWER_SHOWN_MS);
  };
  const pickFear = (key: string) => {
    if (saving) return;
    setFear(key as MomentFear);
    void stage.current?.react();
    if (key === "OWN") setTimeout(() => setStep("own"), ANSWER_SHOWN_MS);
    else void save(key as MomentFear);
  };

  if (helpline) return <HelplineSheet helpline={helpline} />;

  const name = kind ? momentName({ kind, callText: null }) : "";
  const back = () => (BEFORE[step] ? setStep(BEFORE[step]!) : navigation.goBack());
  const sheet = { step, stage, onBack: back };

  switch (step) {
    case "kind":
      return (
        <MomentSheet {...sheet} title="What is coming up?">
          <ChoiceList options={KINDS} selected={kind ? [kind] : []} onToggle={pickKind} />
        </MomentSheet>
      );
    case "day":
      return (
        <MomentSheet {...sheet} over={name} title="Which day?">
          <PlannedDayPicker value={day} onChange={setDay} bare centered />
          <Button label="Next" rightIcon={icons.forward} onPress={() => setStep("fear")} />
        </MomentSheet>
      );
    case "fear":
      return (
        <MomentSheet {...sheet} over={`${name}, ${formatPlannedDay(day)}`} title="What do you fear will happen?">
          <ChoiceList options={FEARS} selected={fear ? [fear] : []} disabled={saving} onToggle={pickFear} />
        </MomentSheet>
      );
    case "own":
      return (
        <MomentSheet {...sheet} title="What do you fear will happen?">
          <WordsField ref={field} value={own} onChangeText={setOwn} maxLength={MAX_WORDS} autoFocus accessibilityLabel="What you fear" placeholder="They will..." />
          <Button label="Save" leftIcon={icons.success} loading={saving} onPress={() => (own.trim() ? void save("OWN") : field.current?.focus())} />
        </MomentSheet>
      );
    default:
      return (
        <MomentSheet step={step} stage={stage} title="Saved" under="After it, we ask if it really happened.">
          {kind === "INTERVIEW" ? <InterviewLead daysLeft={daysUntil(day)} /> : null}
          <Button label="Done" leftIcon={icons.success} onPress={() => navigation.goBack()} />
        </MomentSheet>
      );
  }
}
