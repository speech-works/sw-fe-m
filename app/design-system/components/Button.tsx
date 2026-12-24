import React from "react";
import { ActivityIndicator, StyleProp, ViewStyle } from "react-native";
import PressableScale from "../../components/PressableScale";
import { useTheme } from "../useTheme";
import { useControlFill } from "../ground";
import { radius, hitTarget } from "../primitives/scale";
import { Icon, IconName } from "./Icon";
import { Text } from "./Text";

type ForwardIcon = Extract<IconName, "chevron-right" | "arrow-right" | "external-link">;
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type ButtonSize = "sm" | "md" | "lg";

const HEIGHT: Record<ButtonSize, number> = { sm: 40, md: 48, lg: 56 };
const PADX: Record<ButtonSize, number> = { sm: 16, md: 20, lg: 24 };

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Shown beside the spinner while `loading`. Without it the spinner stands alone. */
  loadingLabel?: string;
  disabled?: boolean;
  /** Says what the button is about. This is the side for icons, in every button. */
  leftIcon?: IconName;
  /** Only "this takes you on": a forward arrow (founder, 23 Dec 2026: icons must not sit left and right at random). */
  rightIcon?: ForwardIcon;
  /** Stretch to container width (default) or hug content. */
  fullWidth?: boolean;
  /** Ink for the `ghost`/`outline` text + border when the button sits on a
   *  bright/custom fill (e.g. an accent-coloured Sheet) — pass the AA-correct
   *  on-fill colour (`accentOn.*`). Solid variants stay dark and ignore this. */
  onColor?: string;
  /** Override the primary fill for context-themed flows. */
  accentColor?: string;
  /** AA-correct foreground for `accentColor`. */
  onAccentColor?: string;
  /**
   * What a screen reader announces instead of the label.
   *
   * For the case where a SHORT label is only unambiguous because of what sits
   * next to it on screen — a row of people each with an "Ask" button, where
   * the name is the neighbouring text and a screen reader gets a list of
   * identical buttons. Leave it unset whenever the label already says enough.
   */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Primary action primitive. Dark-on-bright per the AA rule; pill radius; press
 * feedback via PressableScale (reduced-motion aware). One primary CTA per screen.
 */
export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = "primary",
  size = "lg",
  loading = false,
  loadingLabel,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = true,
  onColor,
  accentColor,
  onAccentColor,
  accessibilityLabel,
  style,
}) => {
  const { colors, scheme } = useTheme();
  const controlFill = useControlFill();
  // The bright orange is a fill. As text on the light scheme it is 2:1, so a
  // button with no fill takes the darker cut there.
  const textInk = scheme === "dark" ? colors.action.primary : colors.text.accent;
  const isDisabled = disabled || loading;

  let bg = accentColor ?? colors.action.primary;
  let fg = onAccentColor ?? colors.action.onPrimary;
  let borderColor: string | undefined;

  if (variant === "primary") {
    // A filled button needs an identifiable boundary (WCAG 1.4.11, 3:1). The
    // orange fill is 8.24:1 on the ink canvas. Both schemes leave this role
    // "transparent" today: the dark label (7.7:1) and the full pill shape carry
    // the button on the white page (founder, 24 Dec 2026). Only the DEFAULT
    // fill gets it — a threaded `accentColor` is an arbitrary hue with
    // no matching edge cut, and guessing one is worse than leaving it alone.
    if (!accentColor && colors.action.primaryEdge !== "transparent") {
      borderColor = colors.action.primaryEdge;
    }
  } else if (variant === "secondary") {
    // A soft fill and no outline (founder pick, 23 Dec 2026), one step off
    // whatever the button stands on, so it never vanishes.
    bg = controlFill;
    fg = colors.action.onSecondary;
  } else if (variant === "ghost") {
    bg = "transparent";
    fg = onColor ?? textInk;
  } else if (variant === "outline") {
    bg = "transparent";
    fg = onColor ?? textInk;
    borderColor = onColor ?? textInk;
  } else if (variant === "danger") {
    bg = "transparent";
    fg = colors.feedback.dangerText;
    borderColor = colors.accent.danger;
  }

  if (isDisabled) {
    bg = bg === "transparent" ? "transparent" : colors.action.disabledBg;
    fg = colors.action.disabledText;
    borderColor = borderColor ? colors.action.disabledText : undefined;
  }

  const containerStyle: ViewStyle = {
    height: HEIGHT[size],
    minHeight: hitTarget.min,
    paddingHorizontal: PADX[size],
    borderRadius: radius.pill,
    backgroundColor: bg,
    borderWidth: borderColor ? 1 : 0,
    borderColor,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: fullWidth ? "stretch" : "flex-start",
  };

  return (
    <PressableScale
      onPress={isDisabled ? undefined : onPress}
      disabled={isDisabled}
      accessibilityLabel={accessibilityLabel}
      style={[containerStyle, style]}
    >
      {loading && loadingLabel ? (
        <>
          <ActivityIndicator color={fg} />
          <Text
            variant="title"
            color={fg}
            center
            numberOfLines={1}
            style={{ flexShrink: 1, minWidth: 0 }}
          >
            {loadingLabel}
          </Text>
        </>
      ) : loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {leftIcon ? <Icon name={leftIcon} size={20} color={fg} /> : null}
          {/* center + single line: a button label must never wrap or left-align
              (an un-centered wrapped label is the classic cramped-button defect).

              flexShrink: RN defaults it to 0 (not 1 like the web), so in this
              row the label could not give way — with an icon beside it, an
              11-character label was overflowing a button with ~290pt to spare.
              Shrinking makes the row share width properly; minWidth guards the
              usual flexbox min-content floor.

              There is deliberately NO adjustsFontSizeToFit here, on either
              platform. It used to be set on iOS only, because RN Android maps it
              to TextView auto-size, which locks its shrink factor to whatever the
              first measurement said; against the fallback font the real glyphs
              then drew wider than the box and, being centred, got sliced at BOTH
              ends ("Let's start" -> "et's star").

              iOS turned out to have the same class of defect through a different
              path. When two Buttons sit in one container with DIFFERENT labels,
              the second label renders at roughly 40% size and minimumFontScale
              (0.7) does not hold it. Verified on a device-sized simulator, one
              variable at a time: untouched -> tiny; this prop off -> correct;
              prop on but both labels made identical -> both correct. The Dialog
              cancel button was the visible victim ("Try again" beside "Get
              help"), and 16 dialogs pass their own cancel label.

              Both platforms now shrink by flex and ellipsize as a last resort. */}
          <Text
            variant="title"
            color={fg}
            center
            numberOfLines={1}
            style={{ flexShrink: 1, minWidth: 0 }}
          >
            {label}
          </Text>
          {rightIcon ? <Icon name={rightIcon} size={20} color={fg} /> : null}
        </>
      )}
    </PressableScale>
  );
};
