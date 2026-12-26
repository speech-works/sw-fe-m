import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import AllTechniques from "../../../../screens/Academy/Library";
import Reels from "../../../../screens/Academy/Library/Reels";
import LibraryVideo from "../../../../screens/Academy/Library/Reels/LibraryVideo";
import TechniquePage from "../../../../screens/Academy/Library/TechniquePage";
import SummaryPage from "../../../../screens/Academy/Library/TechniquePage/SummaryPage";
import { LibStackParamList } from "./types";

const Stack = createNativeStackNavigator<LibStackParamList>();

export default function LibStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Library" component={Reels} />
      <Stack.Screen name="LibraryVideo" component={LibraryVideo} />
      <Stack.Screen name="AllTechniques" component={AllTechniques} />
      <Stack.Screen name="TechniquePage" component={TechniquePage} />
      <Stack.Screen name="SummaryPage" component={SummaryPage} />
    </Stack.Navigator>
  );
}
