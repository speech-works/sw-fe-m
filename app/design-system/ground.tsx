import React, { createContext, useContext } from "react";
import { useTheme } from "./useTheme";

/**
 * What a control is sitting on. A filled control needs a different fill on the
 * page and on a card, but only in the light scheme: the page is white there, so
 * a white control on it would vanish, and a grey one on a grey card would too.
 *
 * `Sheet`, `AnimatedModal`, `Surface`, `Card` and a `ListItem`'s right slot set
 * this for what is inside them. A hand-made card that holds a second button, a
 * chip or answer rows wraps them in `<OnCard>`; a white card inside a sheet
 * (`surface.nestedCard`) wraps them in `<OnCard value={false}>`.
 */
const OnCardContext = createContext(false);

export const OnCard: React.FC<{ value?: boolean; children: React.ReactNode }> = ({
  value = true,
  children,
}) => <OnCardContext.Provider value={value}>{children}</OnCardContext.Provider>;

/** True inside a sheet or a card. */
export const useOnCard = (): boolean => useContext(OnCardContext);

/** The fill for a quiet control (second button, answer row, round button) where it stands. */
export function useControlFill(): string {
  const { colors } = useTheme();
  return useOnCard() ? colors.surface.controlOnCard : colors.surface.controlOnPage;
}
