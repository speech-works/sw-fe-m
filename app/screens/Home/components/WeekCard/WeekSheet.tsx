import React from "react";
import { Button } from "../../../../design-system";
import type { WeeklyCall } from "../../../../api/weeklyCall";
import { weekCardView } from "../../../../util/functions/weekCard";
import { PhoneSheet } from "./PhoneSheet";

export const WeekSheet: React.FC<{
  call: WeeklyCall;
  visible: boolean;
  onClose: () => void;
  onDismissed: () => void;
  onPractise: () => void;
  onTake: () => void;
  onPickAnother: () => void;
}> = ({ call, visible, onClose, onDismissed, onPractise, onTake, onPickAnother }) => {
  const view = weekCardView(call);
  return (
    <PhoneSheet
      visible={visible}
      onClose={onClose}
      onDismissed={onDismissed}
      open={view.kind === "open"}
      days={view.sheetDays}
      eyebrow={view.title}
      title={view.situation}
      body={view.body}
    >
      {view.action === "take" ? (
        <>
          <Button label="Take the call" onPress={onTake} />
          <Button label="Pick another situation" variant="secondary" onPress={onPickAnother} />
        </>
      ) : (
        <Button label="Practise now" onPress={onPractise} />
      )}
    </PhoneSheet>
  );
};
