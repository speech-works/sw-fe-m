import { RouteProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

export type LibStackParamList = {
  Library: { from?: "HOME" | "EXPLORE" | "MOOD_CHECK" } | undefined;
  LibraryVideo: {
    techniqueId: string;
    tutorialId: string;
    /** Open the short version, with only your turns. */
    practice?: boolean;
  };
};
export type LibStackNavigationProp<T extends keyof LibStackParamList> =
  NativeStackNavigationProp<LibStackParamList, T>;
export type LibStackRouteProp<T extends keyof LibStackParamList> = RouteProp<
  LibStackParamList,
  T
>;
