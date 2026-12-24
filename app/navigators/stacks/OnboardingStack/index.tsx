import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import Start from "../../../screens/PreAuth/Start";
import { OnboardingStackParamList } from "./types";

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

/** The start questions, for an account that has no answers yet. */
export default function OnboardingStackNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, gestureEnabled: false }}>
      <Stack.Screen name="Start" component={Start} initialParams={{ signedIn: true }} />
    </Stack.Navigator>
  );
}
