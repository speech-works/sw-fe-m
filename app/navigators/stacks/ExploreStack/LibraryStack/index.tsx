import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import Reels from "../../../../screens/Academy/Library/Reels";
import LibraryVideo from "../../../../screens/Academy/Library/Reels/LibraryVideo";
import { LibStackParamList } from "./types";

const Stack = createNativeStackNavigator<LibStackParamList>();

export default function LibStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Library" component={Reels} />
      <Stack.Screen name="LibraryVideo" component={LibraryVideo} />
    </Stack.Navigator>
  );
}
