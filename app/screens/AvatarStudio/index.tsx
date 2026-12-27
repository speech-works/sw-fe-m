import { useNavigation } from "@react-navigation/native";
import React, { useDeferredValue, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Directions, Gesture, GestureDetector } from "react-native-gesture-handler";
import { updateMyUser } from "../../api/users";
import { showPipMoment } from "../../components/Pip";
import { useUserStore } from "../../stores/user";
import { useAvatarDraftStore } from "../../stores/avatarDraft";
import { useFriendsStore } from "../../stores/friends";
import { useAvatarSavedStore } from "../../stores/avatarSaved";
import {
  BG_COLORS,
  COLLAR_COLORS,
  HAIR_COLORS,
  PART_IDS,
  SKIN_TONES,
} from "../../assets/avatar/registry";
import {
  Button,
  Gradient,
  IconButton,
  Toast,
  Dialog,
  useTheme,
  useNavBarInset,
  spacing,
  space,
  radius,
  duration,
  icons,
} from "../../design-system";
import ScreenView from "../../components/ScreenView";
import { SwatchGrid } from "./components/SwatchGrid";
import { CharmGrid } from "./components/CharmGrid";
import { PartGrid, gridRowTop } from "./components/PartGrid";
import { SlotRoller } from "./components/SlotRoller";
import { StudioStage } from "./components/StudioStage";

type SlotTab =
  | "face"
  | "hair"
  | "beard"
  | "headgear"
  | "eyewear"
  | "collar"
  | "backdrop"
  | "charms";

const SLOT_TABS: { key: SlotTab; label: string }[] = [
  { key: "face", label: "Face" },
  { key: "hair", label: "Hair" },
  { key: "beard", label: "Beard" },
  { key: "headgear", label: "Hats" },
  { key: "eyewear", label: "Glasses" },
  { key: "collar", label: "Clothes" },
  { key: "backdrop", label: "Colour" },
];

/** What friends gave you (friends game). Never parts of the avatar. */
const CHARMS_TAB: (typeof SLOT_TABS)[number] = { key: "charms", label: "Charms" };

/** The avatar's page takes this much of the screen; the panel has the rest. */
const STAGE_SHARE = 0.38;
/** Height of the soft edge over the tiles. */
const FADE = spacing.md;
/** Slots whose first tile is "None". */
const CAN_BE_EMPTY: SlotTab[] = ["hair", "beard", "headgear", "eyewear"];

const TOAST_MS = 2600;
/** Resting gap above the pinned Save footer; the nav-bar inset is added on top. */
const TOAST_BOTTOM = 120;

/**
 * The Avatar Studio — where the user builds the character they own, from the
 * layered avatar kit (the website's kit). Every piece is free to wear; each
 * cell previews the draft wearing it. Saving writes the manifest to the user
 * (PATCH /users/me). The avatar never leaves the screen: only the tiles scroll,
 * and Save is there once something changed. The draft survives an app kill and is never lost on a
 * failed save.
 */
const AvatarStudio = () => {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const navBarInset = useNavBarInset();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { user, setUser } = useUserStore();
  const { draft, loadFromUser, setPart, setColor, isDirty, clear } =
    useAvatarDraftStore();
  const markAvatarSaved = useAvatarSavedStore((s) => s.mark);

  const [tab, setTab] = useState<SlotTab>("face");
  /** The tiles follow a moment later, so the word moves at once under the finger. */
  const shown = useDeferredValue(tab);
  /** Where the tiles of the open tab started. */
  const opened = useRef<{ tab: SlotTab; top: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; icon?: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The pending navigation action captured by the unsaved-changes guard — its
  // presence drives the DS confirm Dialog (no native Alert).
  const [pendingLeave, setPendingLeave] = useState<unknown>(null);

  useEffect(() => {
    loadFromUser(user?.avatarManifest);
    // Intentionally once on mount: mid-session user refetches must not clobber
    // the in-progress draft (loadFromUser also self-guards when dirty).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  // Unsaved-changes guard — navigation events, not exit-button bookkeeping.
  // Preventing the leave and stashing the action lets the DS confirm Dialog
  // decide; discarding resets the draft (→ not dirty) and re-dispatches, which
  // the guard then waves through.
  useEffect(() => {
    const unsub = navigation.addListener("beforeRemove", (e: any) => {
      if (!useAvatarDraftStore.getState().isDirty() || saving) return;
      e.preventDefault();
      setPendingLeave(e.data.action);
    });
    return unsub;
  }, [navigation, saving]);

  const confirmDiscard = () => {
    const action = pendingLeave;
    setPendingLeave(null);
    useAvatarDraftStore.getState().reset();
    if (action) navigation.dispatch(action as any);
  };

  // Horizontal fling on the panel pages between slots (next/prev), so the whole
  // content area is swipeable — not just the dock. Functional setState reads the
  // latest tab; clamps at the ends. A fling coexists with the vertical scroll
  // and taps (it's a distinct flick), matching the app's lens-swipe convention.
  const friendsOn = useFriendsStore((s) => s.on);
  const tabs = friendsOn ? [...SLOT_TABS, CHARMS_TAB] : SLOT_TABS;
  const goTab = (dir: 1 | -1) =>
    setTab((cur) => {
      const idx = tabs.findIndex((t) => t.key === cur);
      const next = Math.min(tabs.length - 1, Math.max(0, idx + dir));
      return tabs[next].key;
    });

  const tabSwipe = Gesture.Race(
    Gesture.Fling().direction(Directions.LEFT).numberOfPointers(1).runOnJS(true).onEnd(() => goTab(1)),
    Gesture.Fling().direction(Directions.RIGHT).numberOfPointers(1).runOnJS(true).onEnd(() => goTab(-1)),
  );

  const showToast = (message: string, icon?: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ message, icon });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  };

  const handleSave = async () => {
    if (!draft || saving) return;
    setSaving(true);
    try {
      const saved = await updateMyUser({ avatarManifest: draft });
      setUser(saved);
      clear();
      // Only on the success path, and only after the server has agreed. Home
      // greets the new avatar as they land on it; marking this any earlier would
      // celebrate a save that might still fail.
      markAvatarSaved();
      showToast("Avatar saved");
      // The "Avatar saved" moment (founder 2026-11-26), played by the avatar just saved (2026-11-27), not by Pip.
      // Not awaited: the host lives above navigation. Home's sheen stays.
      void showPipMoment("avatar-saved", { look: saved.avatarManifest ?? draft });
      navigation.goBack();
    } catch (error) {
      console.error("Avatar save failed:", error);
      // The draft is persisted — the user's labor survives the failure.
      showToast("Couldn't save. Your changes are kept", icons.warning);
    } finally {
      setSaving(false);
    }
  };

  if (!draft) return null; // one frame while the store hydrates

  const dirty = isDirty();
  const gridWidth = width - space.screenX * 2;
  const slot = shown === "backdrop" ? "bg" : shown === "charms" ? null : shown;
  // Open on the row that holds the worn part. Asked once per tab: a pick must
  // never move the tiles under the finger.
  const wornTop = () => {
    if (!slot) return 0;
    const empty = CAN_BE_EMPTY.includes(shown) ? 1 : 0;
    const worn = draft.parts[slot];
    const index = (worn ? PART_IDS[slot].indexOf(worn) : 0) + (worn ? empty : 0);
    return gridRowTop(gridWidth, index, PART_IDS[slot].length + empty);
  };
  if (opened.current?.tab !== shown) opened.current = { tab: shown, top: wornTop() };

  return (
    <ScreenView style={styles.screen}>
      <StudioStage
        draft={draft}
        width={width}
        height={Math.round(height * STAGE_SHARE) + radius.sheet}
        top={insets.top}
        covered={radius.sheet}
      />
      <View style={[styles.back, { top: insets.top + space.inlineGap }]}>
        <IconButton name={icons.back} accessibilityLabel="Go back" onPress={() => navigation.goBack()} />
      </View>

      <View style={[styles.panel, { backgroundColor: colors.background.canvas }]}>
        <SlotRoller items={tabs} activeKey={tab} onSelect={setTab} width={width} />

        {shown === "face" && (
          <SwatchGrid
            swatches={SKIN_TONES}
            selectedHex={draft.colors.skin}
            onSelect={(hex) => setColor("skin", hex)}
            rowInset={space.screenX}
          />
        )}
        {shown === "hair" && (
          <SwatchGrid
            swatches={HAIR_COLORS}
            selectedHex={draft.colors.hair}
            onSelect={(hex) => setColor("hair", hex)}
            rowInset={space.screenX}
          />
        )}
        {shown === "collar" && (
          <SwatchGrid
            swatches={COLLAR_COLORS}
            selectedHex={draft.colors.collar}
            onSelect={(hex) => setColor("collar", hex)}
            rowInset={space.screenX}
          />
        )}
        {shown === "backdrop" && (
          <SwatchGrid
            swatches={BG_COLORS}
            selectedHex={draft.colors.bg}
            onSelect={(hex) => setColor("bg", hex)}
            rowInset={space.screenX}
          />
        )}

        <GestureDetector gesture={tabSwipe}>
          <View style={styles.tiles}>
            <ScrollView
              key={shown}
              style={StyleSheet.absoluteFill}
              showsVerticalScrollIndicator={false}
              contentOffset={{ x: 0, y: opened.current?.top ?? 0 }}
              contentContainerStyle={{
                paddingHorizontal: space.screenX,
                paddingTop: FADE,
                paddingBottom: dirty ? spacing.lg : Math.max(insets.bottom, spacing.lg) + spacing.lg,
              }}
            >
              {shown === "face" && (
                <PartGrid
                  slot="face"
                  ids={PART_IDS.face}
                  draft={draft}
                  width={gridWidth}
                  onSelect={(id) => setPart("face", id)}
                />
              )}
              {shown === "hair" && (
                <PartGrid
                  slot="hair"
                  ids={PART_IDS.hair}
                  draft={draft}
                  width={gridWidth}
                  onSelect={(id) => setPart("hair", id)}
                  allowNone
                />
              )}
              {shown === "beard" && (
                <PartGrid
                  slot="beard"
                  ids={PART_IDS.beard}
                  draft={draft}
                  width={gridWidth}
                  onSelect={(id) => setPart("beard", id)}
                  allowNone
                />
              )}
              {shown === "headgear" && (
                <PartGrid
                  slot="headgear"
                  ids={PART_IDS.headgear}
                  draft={draft}
                  width={gridWidth}
                  onSelect={(id) => setPart("headgear", id)}
                  allowNone
                />
              )}
              {shown === "eyewear" && (
                <PartGrid
                  slot="eyewear"
                  ids={PART_IDS.eyewear}
                  draft={draft}
                  width={gridWidth}
                  onSelect={(id) => setPart("eyewear", id)}
                  allowNone
                />
              )}
              {shown === "collar" && (
                <PartGrid
                  slot="collar"
                  ids={PART_IDS.collar}
                  draft={draft}
                  width={gridWidth}
                  onSelect={(id) => setPart("collar", id)}
                />
              )}
              {shown === "charms" && <CharmGrid width={gridWidth} />}
              {shown === "backdrop" && (
                <PartGrid
                  slot="bg"
                  ids={PART_IDS.bg}
                  draft={draft}
                  width={gridWidth}
                  onSelect={(id) => setPart("bg", id)}
                />
              )}
            </ScrollView>
            {/* The tiles melt away under the words, not against a hard edge. */}
            <View pointerEvents="none" style={styles.fade}>
              <Gradient token="canvasFade" style={StyleSheet.absoluteFill} />
            </View>
            {dirty || saving ? (
              <View pointerEvents="none" style={[styles.fade, styles.fadeOverSave]}>
                <Gradient token="canvasFade" style={StyleSheet.absoluteFill} />
              </View>
            ) : null}
          </View>
        </GestureDetector>

        {dirty || saving ? (
          <Animated.View
            entering={FadeIn.duration(duration.base)}
            style={[styles.save, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}
          >
            <Button label={saving ? "Saving…" : "Save"} onPress={handleSave} disabled={saving} />
          </Animated.View>
        ) : null}
      </View>

      {/* Inline result toast (EditProfile precedent — never the global modal). */}
      {toast ? (
        // Anchored to the window, not to the panel — and its offset is a fixed 120 rather than an inset-aware
        // one. Under edge-to-edge the Page's pinned Save footer rose by the nav
        // bar height while this did not, so on Android the toast landed on top
        // of the Save button. useNavBarInset() restores the original gap and is
        // 0 on iOS, which is untouched. See design-system/useNavBarInset.ts.
        <View
          style={[styles.toastWrap, { bottom: TOAST_BOTTOM + navBarInset }]}
          pointerEvents="none"
        >
          <Toast
            message={toast.message}
            icon={(toast.icon as any) ?? undefined}
            iconColor={toast.icon ? colors.feedback.warningText : undefined}
          />
        </View>
      ) : null}

      {/* Unsaved-changes confirm — the DS Dialog, not a native Alert. Closing
          (backdrop / "Keep editing") is the safe default; "Discard" leaves. */}
      <Dialog
        visible={pendingLeave != null}
        onClose={() => setPendingLeave(null)}
        title="Keep editing?"
        message="Your avatar has unsaved changes."
        confirmLabel="Discard"
        destructive
        onConfirm={confirmDiscard}
        cancelLabel="Keep editing"
      />
    </ScreenView>
  );
};

export default AvatarStudio;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  back: { position: "absolute", left: space.screenX },
  panel: {
    flex: 1,
    marginTop: -radius.sheet,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  tiles: { flex: 1, marginTop: -FADE },
  /** The token darkens downward; here it must darken upward. */
  fade: { position: "absolute", top: 0, left: 0, right: 0, height: FADE, transform: [{ scaleY: -1 }] },
  fadeOverSave: { top: undefined, bottom: 0, transform: [] },
  save: { marginTop: -spacing.md, paddingTop: spacing.xs, paddingHorizontal: space.screenX },
  toastWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    // `bottom` is applied inline — it needs the Android nav-bar inset added.
    alignItems: "center",
  },
});
