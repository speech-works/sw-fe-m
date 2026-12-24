import React from "react";
import { View, ViewStyle } from "react-native";
import PressableScale from "../../components/PressableScale";
import { useTheme } from "../useTheme";
import { OnCard } from "../ground";
import { radius, space, size, borderWidth, opacity } from "../primitives/scale";
import { iconTileFor, IconTileKey } from "../iconTiles";
import { Icon, IconName } from "./Icon";
import { Text } from "./Text";

const CHIP = size.avatarChip; // leading icon-chip diameter (48)
const PAD_H = space.cardPad; // 16

export interface ListItemProps {
  label: string;
  sublabel?: string;
  value?: string;
  leftIcon?: IconName;
  /** Icon tile colour, for when two neighbours have the same icon. Default: the icon's own. */
  tile?: IconTileKey;
  right?: React.ReactNode;
  showChevron?: boolean;
  /** Render an inset hairline at the bottom (aligned to the text, not the chip). */
  divider?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /**
   * Inert and visibly dimmed. Use while an action started from this row is
   * still in flight — a row that stays pressable during a request is how one
   * tap becomes two POSTs.
   */
  disabled?: boolean;
}

/**
 * Standard settings-style row (≥44 tap target). A fixed-size leading icon chip
 * gives every row the same left column, so titles align and the optional inset
 * `divider` lines up with the text.
 */
export const ListItem: React.FC<ListItemProps> = ({
  label,
  sublabel,
  value,
  leftIcon,
  tile: tileKey,
  right,
  showChevron,
  divider,
  onPress,
  onLongPress,
  disabled,
}) => {
  const { colors } = useTheme();
  const rowStyle: ViewStyle = {
    flexDirection: "row",
    alignItems: "center",
    gap: space.iconText,
    minHeight: size.row,
    paddingHorizontal: PAD_H,
    paddingVertical: space.cardPad,
    backgroundColor: colors.surface.default,
    opacity: disabled ? opacity.disabled : 1,
  };
  const tile = leftIcon ? colors.iconTile[tileKey ?? iconTileFor(leftIcon)] : undefined;
  const textInset = leftIcon ? PAD_H + CHIP + space.iconText : PAD_H;

  const content = (
    <>
      {leftIcon && tile ? (
        <View
          style={{
            width: CHIP,
            height: CHIP,
            borderRadius: radius.md,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: tile.bg,
            borderWidth: borderWidth.hairline,
            borderColor: colors.border.default,
          }}
        >
          <Icon name={leftIcon} size={22} color={tile.on} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text variant="title">{label}</Text>
        {sublabel ? (
          <Text variant="bodySm" color="secondary" style={{ marginTop: space.titleSub }}>
            {sublabel}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="bodySm" color="secondary">
          {value}
        </Text>
      ) : null}
      <OnCard>{right}</OnCard>
      {showChevron ? <Icon name="chevron-right" size={20} color={colors.text.tertiary} /> : null}
      {divider ? (
        <View
          style={{
            position: "absolute",
            left: textInset,
            right: PAD_H,
            bottom: 0,
            height: borderWidth.hairline,
            backgroundColor: colors.border.hairline,
          }}
        />
      ) : null}
    </>
  );

  if ((onPress || onLongPress) && !disabled) {
    return (
      <PressableScale onPress={onPress} onLongPress={onLongPress} style={rowStyle}>
        {content}
      </PressableScale>
    );
  }
  return <View style={rowStyle}>{content}</View>;
};
