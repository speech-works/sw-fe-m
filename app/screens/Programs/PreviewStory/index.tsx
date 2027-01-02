import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOut, useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Button, Icon, icons, size, spacing, Spinner, Text, useTheme } from "../../../design-system";
import PressableScale from "../../../components/PressableScale";
import { PREVIEW_STORIES } from "../../../constants/previewStories";
import type { ExploreStackNavigationProp, ExploreStackRouteProp } from "../../../navigators/stacks/ExploreStack/types";
import { ANALYTICS_EVENTS } from "../../../util/analytics/analyticsEvents";
import { track } from "../../../util/analytics/postHog";
import { isPreviewStoryUrl, previewStoryPlayed, previewStoryUrl, readStoryMessage } from "../../../util/packs/previewStory";

/** No first picture after this long: say so, with a way to try again. */
const LOAD_LIMIT_MS = 25_000;

/**
 * One free preview story, full screen. The story is a web page (constants/previewStories.ts); this screen only loads it, and listens
 * for its close and buy buttons. BUYING HAPPENS ON THE PROGRAM PAGE: the story's button goes back there and opens the same sheet as
 * the page's own button, so there is one way to pay, with one set of guards.
 */
const PreviewStoryScreen = () => {
  const navigation = useNavigation<ExploreStackNavigationProp<"PreviewStory">>();
  const { catalogKey, packId, storyId, price } = useRoute<ExploreStackRouteProp<"PreviewStory">>().params;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const calm = useReducedMotion();
  const story = PREVIEW_STORIES[catalogKey]?.find((s) => s.id === storyId) ?? null;
  const [state, setState] = useState<"loading" | "playing" | "failed">("loading");
  const [round, setRound] = useState(0);
  const left = useRef(false);
  const atEnd = useRef(false);

  // The first edges and price are kept: a new address would start the story again.
  const [first] = useState({ price, edges: { top: insets.top, bottom: insets.bottom } });
  const uri = useMemo(() => (story ? previewStoryUrl(story, first.price, first.edges) : null), [story, first]);

  useEffect(() => {
    track(ANALYTICS_EVENTS.PREVIEW_STORY_OPENED, { catalogKey, story: storyId });
  }, [catalogKey, storyId]);

  useEffect(() => {
    if (state !== "loading") return;
    const t = setTimeout(() => setState("failed"), LOAD_LIMIT_MS);
    return () => clearTimeout(t);
  }, [state, round]);

  const leave = useCallback(
    (how: "close" | "later" | "buy") => {
      if (left.current) return;
      left.current = true;
      if (how === "buy") {
        navigation.popTo("ProgramDetail", { catalogKey, packId, buy: Date.now() });
      } else {
        navigation.goBack();
      }
    },
    [navigation, catalogKey, packId],
  );

  // Every way out, also Android's back button, is counted once.
  useEffect(
    () => () => {
      track(ANALYTICS_EVENTS.PREVIEW_STORY_LEFT, { catalogKey, story: storyId, reachedEnd: atEnd.current });
    },
    [catalogKey, storyId],
  );

  const onMessage = useCallback(
    (e: WebViewMessageEvent) => {
      const m = readStoryMessage(e.nativeEvent.data);
      if (!m) return;
      if (m.type === "ready") {
        setState("playing");
        void previewStoryPlayed(catalogKey, storyId);
      } else if (m.type === "end") {
        if (!atEnd.current) track(ANALYTICS_EVENTS.PREVIEW_STORY_ENDED, { catalogKey, story: storyId });
        atEnd.current = true;
      } else if (m.type === "error") {
        console.warn("[PreviewStory]", storyId, m.message);
      } else {
        if (m.type === "buy") track(ANALYTICS_EVENTS.PREVIEW_STORY_BUY_TAPPED, { catalogKey, story: storyId });
        leave(m.type);
      }
    },
    [catalogKey, storyId, leave],
  );

  const again = useCallback(() => {
    setState("loading");
    setRound((n) => n + 1);
  }, []);

  const bg = story?.color ?? colors.background.canvas;
  const ink = story ? (story.light ? "#1C1B21" : "#FFFFFF") : colors.text.primary;
  const failed = state === "failed" || !uri;
  return (
    <View style={[styles.root, { backgroundColor: bg }]}>
      {uri && !failed ? (
        <WebView
          key={round}
          source={{ uri }}
          style={{ backgroundColor: bg }}
          originWhitelist={["https://*", "http://*", "about:*"]}
          onShouldStartLoadWithRequest={(r) => isPreviewStoryUrl(r.url)}
          onMessage={onMessage}
          onError={() => setState("failed")}
          onHttpError={(e) => {
            if (e.nativeEvent.url.split("?")[0] === uri.split("?")[0]) setState("failed");
          }}
          // The system took the page's memory away: start the story again rather than show an empty screen.
          onContentProcessDidTerminate={again}
          onRenderProcessGone={again}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          setSupportMultipleWindows={false}
          setBuiltInZoomControls={false}
          textZoom={100}
          textInteractionEnabled={false}
          allowsLinkPreview={false}
          dataDetectorTypes="none"
          webviewDebuggingEnabled={__DEV__}
        />
      ) : null}
      {state !== "playing" ? (
        <Animated.View exiting={calm ? undefined : FadeOut.duration(220)} style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: bg }]}>
          <PressableScale
            onPress={() => leave("close")}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={[styles.close, { top: insets.top + spacing.sm }]}
          >
            <Icon name={icons.close} size={size.icon} color={ink} />
          </PressableScale>
          {failed ? (
            <View style={styles.failed}>
              <Text variant="title" color={ink} center maxFontSizeMultiplier={1.5}>
                The story did not load
              </Text>
              <Text variant="body" color={ink} center maxFontSizeMultiplier={1.5}>
                Check your internet, then try again.
              </Text>
              {uri ? <Button label="Try again" onPress={again} /> : null}
            </View>
          ) : (
            <Spinner color={ink} />
          )}
        </Animated.View>
      ) : null}
    </View>
  );
};

export default PreviewStoryScreen;

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.xl },
  close: { position: "absolute", left: spacing.sm, width: size.backBtn, height: size.backBtn, alignItems: "center", justifyContent: "center" },
  failed: { gap: spacing.md, alignSelf: "stretch" },
});
