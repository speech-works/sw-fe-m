import React, { useState } from "react";

import { FRIENDS } from "../../friends/friends";
import { forInterview, isReady, nextBeat, tasksLeft, withoutEnergy } from "../../friends/game";
import { useFriendsStore, useHardDay } from "../../stores/friends";
import { FriendLead, openFriend, openProgramOf } from "./pieces";

/** After a practice: how far it is to the next friend. */
export function NextFriendLead({ go }: { go: (then: () => void) => void }) {
  const state = useFriendsStore();
  const [now] = useState(Date.now);
  if (!state.on || !state.synced) return null;
  const beat = nextBeat(state, now);
  if (!beat) return null;
  const friend = FRIENDS[beat.friend];
  if (isReady(state, beat, now))
    return (
      <FriendLead
        friend={friend}
        shade={beat.meeting}
        title={beat.meeting ? "Someone is here" : `${friend.name} is back`}
        sub="Say hi"
        onPress={() => go(() => openFriend())}
      />
    );
  const left = tasksLeft(state, beat);
  if (!left) return null;
  return (
    <FriendLead
      friend={friend}
      shade={beat.meeting}
      title={`${left} more to go`}
      sub={beat.meeting ? "Then you meet someone new" : `Then ${friend.name} comes back`}
      onPress={() => go(() => undefined)}
    />
  );
}

/** Out of energy: a program day needs none. */
export function NoEnergyLead({ go }: { go: (then: () => void) => void }) {
  const state = useFriendsStore();
  const hardDay = useHardDay();
  if (!state.on || !state.synced) return null;
  const step = withoutEnergy(state, Date.now());
  if (!step) return null;
  const fact = state.programs[step.friend.program!.catalogKey];
  if (!fact?.owned && (hardDay || state.quiet)) return null;
  return <FriendLead friend={step.friend} title={step.title} sub={step.sub} onPress={() => go(() => openProgramOf(step.friend, fact?.packId, "energy"))} />;
}

/** An interview was saved: Sam's program is about exactly that. */
export function InterviewLead({ daysLeft }: { daysLeft: number }) {
  const state = useFriendsStore();
  const hardDay = useHardDay();
  if (!state.on || !state.synced) return null;
  const step = forInterview(state, daysLeft);
  const fact = state.programs[step.friend.program!.catalogKey];
  if (!fact?.packId || (!fact.owned && (hardDay || state.quiet))) return null;
  return <FriendLead friend={step.friend} title={step.title} sub={step.sub} onPress={() => openProgramOf(step.friend, fact.packId, "interview")} />;
}
