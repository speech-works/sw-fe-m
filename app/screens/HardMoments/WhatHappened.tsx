import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useRef, useState } from "react";

import { answerMoment, planMoment, type Moment, type MomentNext, type MomentOutcome } from "../../api/moments";
import { Button, ChoiceList, icons, TextLink } from "../../design-system";
import { track } from "../../util/analytics/postHog";
import { ANALYTICS_EVENTS } from "../../util/analytics/analyticsEvents";
import type { DoneStageHandle } from "../Academy/DailyPractice/components/DonePractice/DoneStage";
import { PlannedDayPicker, defaultPlannedDay } from "../Programs/GoalsReport/PlannedDayPicker";
import { MomentSheet } from "./MomentSheet";
import { useSaving } from "./useSaving";
import { CALL_OUTCOMES, NEXTS, OUTCOMES, fearText, momentName } from "./words";

type Step = "ask" | "next" | "end" | "day";

const END: Record<MomentOutcome, { title: string; under?: string }> = {
  NO: { title: "It did not happen", under: "We tell you this before the next one." },
  YES: { title: "You went anyway" },
  A_LITTLE: { title: "You went anyway" },
  DONE: { title: "You made the call" },
  NOT_GONE: { title: "That is OK", under: "Do you want to try it another day?" },
};

/** After a hard moment: did the fear come true? One tap, and one more only if it did. */
export default function WhatHappened() {
  const navigation = useNavigation<any>();
  const { moment } = useRoute<any>().params as { moment: Moment };
  const stage = useRef<DoneStageHandle>(null);
  const [step, setStep] = useState<Step>("ask");
  const [outcome, setOutcome] = useState<MomentOutcome | null>(null);
  const [next, setNext] = useState<MomentNext | null>(null);
  const [day, setDay] = useState(defaultPlannedDay);
  const { saving, run } = useSaving();
  const close = () => navigation.goBack();
  const name = momentName(moment);

  const answer = async (key: MomentOutcome) => {
    if (saving) return;
    setOutcome(key);
    void stage.current?.react();
    if ((await run(() => answerMoment(moment.id, key).then(() => true))) !== true) return;
    track(ANALYTICS_EVENTS.HARD_MOMENT_ANSWERED, { kind: moment.kind });
    setStep(key === "YES" || key === "A_LITTLE" ? "next" : "end");
  };
  const didNext = async (key: MomentNext) => {
    if (saving || !outcome) return;
    setNext(key);
    void stage.current?.react();
    if ((await run(() => answerMoment(moment.id, outcome, key).then(() => true))) === true) setStep("end");
  };
  const newDay = async () => {
    if ((await run(() => planMoment(moment.id, day).then(() => true))) === true) close();
  };

  if (step === "ask")
    return moment.fear ? (
      <MomentSheet step={step} stage={stage} onBack={close} over={`You feared \u201C${fearText(moment)}\u201D`} title="Did it happen?">
        <ChoiceList options={OUTCOMES} selected={outcome ? [outcome] : []} disabled={saving} onToggle={(k) => void answer(k as MomentOutcome)} />
      </MomentSheet>
    ) : (
      <MomentSheet step={step} stage={stage} onBack={close} over={name} title="Did you make the call?">
        <ChoiceList options={CALL_OUTCOMES} selected={outcome ? [outcome] : []} disabled={saving} onToggle={(k) => void answer(k as MomentOutcome)} />
      </MomentSheet>
    );
  if (step === "next")
    return (
      <MomentSheet step={step} stage={stage} title="What did you do next?">
        <ChoiceList options={NEXTS} selected={next ? [next] : []} disabled={saving} onToggle={(k) => void didNext(k as MomentNext)} />
      </MomentSheet>
    );
  if (step === "day")
    return (
      <MomentSheet step={step} stage={stage} onBack={() => setStep("end")} over={name} title="Which day?">
        <PlannedDayPicker value={day} onChange={setDay} bare centered />
        <Button label="Save" leftIcon={icons.success} loading={saving} onPress={() => void newDay()} />
      </MomentSheet>
    );
  const end = END[outcome ?? "NO"];
  return (
    <MomentSheet step={step} stage={stage} title={end.title} under={end.under}>
      {outcome === "NOT_GONE" ? (
        <>
          <Button label="Pick a day" leftIcon={icons.plannedDay} onPress={() => setStep("day")} />
          <TextLink label="Not now" variant="body" color="secondary" onPress={close} />
        </>
      ) : (
        <Button label="Done" leftIcon={icons.success} onPress={close} />
      )}
    </MomentSheet>
  );
}
