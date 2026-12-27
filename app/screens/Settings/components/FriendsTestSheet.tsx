import React from "react";
import { StyleSheet, View } from "react-native";

import { Button, ListItem, Sheet, Toggle, icons, radius, spacing } from "../../../design-system";
import { PROGRAM_FRIENDS } from "../../../friends/friends";
import { useFriendsStore } from "../../../stores/friends";

/** Hidden: opens after seven taps on the version. It switches the friends game on for this phone only. */
export function FriendsTestSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const s = useFriendsStore();
  const allDone = PROGRAM_FRIENDS.every((f) => s.pretendDone.includes(f.id));
  return (
    <Sheet visible={visible} onClose={onClose} title="Friends game test">
      <View style={styles.body}>
        <View style={styles.group}>
        <ListItem divider={s.on} label="Friends game" sublabel="Only on this phone" right={<Toggle value={s.on} onChange={s.setOn} />} />
        {s.on ? (
          <>
            <ListItem divider label="No waiting" sublabel="The next one can come today" right={<Toggle value={s.noWaiting} onChange={(noWaiting) => s.test({ noWaiting })} />} />
            <ListItem
              label="Programs finished"
              sublabel="Wakes the sleeping charms"
              right={<Toggle value={allDone} onChange={(on) => s.test({ pretendDone: on ? PROGRAM_FRIENDS.map((f) => f.id) : [] })} />}
            />
          </>
        ) : null}
        </View>
        {s.on ? (
          <>
            <Button label="Finish the small tasks" leftIcon={icons.success} onPress={() => s.test({ done: ["READING", "VIDEO", "EXPOSURE"] })} />
            <Button label="Start over" variant="secondary" onPress={s.startOver} />
          </>
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({ body: { gap: spacing.md, paddingBottom: spacing.lg }, group: { borderRadius: radius.card, overflow: "hidden" } });
