import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer, StackActions } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
// @ts-expect-error: the package ships no types.
import { act, create } from "react-test-renderer";
import { navigationRef } from "../../util/functions/navigation";
import { backGoesHome } from "../stacks/ExploreStack/MoodCheckStack/FollowUpStack/backGoesHome";

const Outer = createNativeStackNavigator<any>();
const Tabs = createBottomTabNavigator<any>();
const Explore = createNativeStackNavigator<any>();
const Mood = createNativeStackNavigator<any>();
const Empty = () => null;
let video: any;
const Video = ({ navigation }: any) => {
  video = navigation;
  return null;
};
const MoodStack = () => (
  <Mood.Navigator>
    <Mood.Screen name="FollowUp" component={Empty} />
    <Mood.Screen name="LibraryVideo" component={Video} listeners={backGoesHome} />
  </Mood.Navigator>
);
const ExploreStack = () => (
  <Explore.Navigator>
    <Explore.Screen name="Explore" component={Empty} />
    <Explore.Screen name="MoodCheckStack" component={MoodStack} />
  </Explore.Navigator>
);
const Root = () => (
  <Tabs.Navigator tabBar={Empty}>
    <Tabs.Screen name="HOME" component={Empty} />
    <Tabs.Screen name="EXPLORE" component={ExploreStack} />
  </Tabs.Navigator>
);

const names = () => {
  const out: string[] = [];
  let s: any = navigationRef.getRootState();
  while (s) {
    const r = s.routes[s.index ?? 0];
    out.push(r.name);
    s = r.state;
  }
  return out;
};
let tree: any;
beforeEach(async () => {
  await act(async () => {
    tree = create(
      <NavigationContainer ref={navigationRef}>
        <Outer.Navigator>
          <Outer.Screen name="Root" component={Root} />
          <Outer.Screen name="MoodCheckStack" component={MoodStack} />
        </Outer.Navigator>
      </NavigationContainer>,
    );
  });
});
afterEach(() => act(async () => tree.unmount()));

/** Above the tabs. */
const openAbove = async () => {
  await act(async () => navigationRef.navigate("MoodCheckStack"));
  await act(async () => navigationRef.navigate("LibraryVideo"));
};

it("back from the video goes Home and closes the mood check", async () => {
  await openAbove();
  expect(names()).toEqual(["MoodCheckStack", "LibraryVideo"]);
  await act(async () => video.goBack());
  expect(names()).toEqual(["Root", "HOME"]);
  expect(navigationRef.getRootState().routes).toHaveLength(1);
});

it("the iPhone edge swipe, a pop, still shows the suggestions", async () => {
  await openAbove();
  await act(async () => video.dispatch(StackActions.pop()));
  expect(names()).toEqual(["MoodCheckStack", "FollowUp"]);
});

it("does the same when the mood check is open inside the Explore tab", async () => {
  await act(async () => navigationRef.navigate("Root", { screen: "EXPLORE", params: { screen: "MoodCheckStack", initial: false } }));
  await act(async () => navigationRef.navigate("LibraryVideo"));
  expect(names()).toEqual(["Root", "EXPLORE", "MoodCheckStack", "LibraryVideo"]);
  await act(async () => video.goBack());
  expect(names()).toEqual(["Root", "HOME"]);
  await act(async () => navigationRef.navigate("Root", { screen: "EXPLORE" }));
  expect(names()).toEqual(["Root", "EXPLORE", "Explore"]);
});
