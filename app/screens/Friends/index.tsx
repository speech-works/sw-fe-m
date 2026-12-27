import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useState } from "react";

import type { FriendId } from "../../friends/friends";
import { nextBeat } from "../../friends/game";
import { useFriendsStore } from "../../stores/friends";
import { FriendVisit } from "./FriendVisit";
import { CharmWakes } from "./CharmWakes";

/** Someone is here to talk, or a charm wakes up. What it shows is decided once, as it opens. */
const FriendScreen = () => {
  const navigation = useNavigation();
  const wake = (useRoute().params as { wake?: FriendId } | undefined)?.wake;
  const [beat] = useState(() => nextBeat(useFriendsStore.getState(), Date.now()));
  const close = () => {
    if (navigation.canGoBack()) navigation.goBack();
  };
  if (wake) return <CharmWakes id={wake} onClose={close} />;
  return beat ? <FriendVisit beat={beat} onClose={close} /> : null;
};

export default FriendScreen;
