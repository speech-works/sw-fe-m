import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { AvatarManifest, AvatarSlot } from "../../../types/avatar";
import { PART_LABELS, SLOT_FALLBACK } from "../../../assets/avatar/registry";
import { UserAvatar } from "../../../components/UserAvatar";
import PressableScale from "../../../components/PressableScale";
import {
  useTheme,
  spacing,
  radius,
  borderWidth,
} from "../../../design-system";

interface PartGridProps {
  slot: AvatarSlot;
  /** Part ids to offer, in the kit's order. */
  ids: string[];
  draft: AvatarManifest;
  onSelect: (id: string | null) => void;
  /** Width of the whole grid. */
  width: number;
  /** Offer an empty-slot cell (hair, beard, headgear, eyewear). */
  allowNone?: boolean;
}

/** Tiles in a row: a slot with few parts gets larger ones. */
const columnsFor = (count: number) => (count <= 9 ? 3 : 4);
const GAP = spacing.sm;
const gridCell = (width: number, count: number) => {
  const columns = columnsFor(count);
  return Math.floor((width - GAP * (columns - 1)) / columns);
};
/** How far down the grid the row of the tile at `index` starts. */
export const gridRowTop = (width: number, index: number, count: number) =>
  Math.floor(Math.max(0, index) / columnsFor(count)) * (gridCell(width, count) + GAP);

/**
 * The wardrobe picker for one slot. Each cell previews the CURRENT draft
 * wearing that option, so the user sees the actual outcome, not a catalog
 * thumbnail. Every part is free to wear.
 */
export const PartGrid: React.FC<PartGridProps> = ({
  slot,
  ids,
  draft,
  onSelect,
  width,
  allowNone,
}) => {
  const side = gridCell(width, ids.length + (allowNone ? 1 : 0));
  const { colors, elevation } = useTheme();
  const selectedId = draft.parts[slot] ?? SLOT_FALLBACK[slot] ?? null;

  /**
   * One preview manifest per cell, built once. Every cell draws a still
   * `UserAvatar`, which is memoised; rebuilding the manifests in the render
   * loop would change their identity every pass and the memo would never hit.
   * `ids` is keyed on its contents, not its identity, for the same reason.
   */
  const ordered = useMemo(
    () => [...ids],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join(",")],
  );

  const previews = useMemo(() => {
    const map = new Map<string | null, AvatarManifest>();
    const all: (string | null)[] = allowNone ? [null, ...ordered] : [...ordered];
    all.forEach((id) => {
      map.set(id, { ...draft, parts: { ...draft.parts, [slot]: id } });
    });
    return map;
  }, [draft, slot, allowNone, ordered]);

  const cell = (id: string | null) => {
    const selected = selectedId === id;
    const label = id === null ? "None" : PART_LABELS[id] ?? id;
    const preview = previews.get(id) as AvatarManifest;

    return (
      <PressableScale
        key={id ?? "none"}
        onPress={() => onSelect(id)}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={label}
        style={[
          styles.cell,
          { width: side, height: side },
          { backgroundColor: colors.surface.default },
          elevation.e1,
          selected && {
            borderColor: colors.action.primary,
            borderWidth: borderWidth.thick,
          },
        ]}
      >
        {/* The backdrop tiles show the shape; the others show the person, as large as the tile allows. */}
        <UserAvatar manifest={preview} size={side - spacing.md} shape={slot === "bg" ? "circle" : "ring"} />
      </PressableScale>
    );
  };

  return (
    <View style={styles.grid}>
      {allowNone ? cell(null) : null}
      {ordered.map((id) => cell(id))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
  cell: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.input,
    borderWidth: borderWidth.thick,
    borderColor: "transparent",
  },
});
