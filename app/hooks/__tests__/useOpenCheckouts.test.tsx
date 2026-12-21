/**
 * P5: the hook every program surface reads to hide a buy line while a
 * payment is open. It must follow the records and the latch as they change,
 * and read again when purchases may have changed.
 */
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
// eslint-disable-next-line @typescript-eslint/no-require-imports -- no types for it, same as useStorePrices.test
const TestRenderer = require("react-test-renderer");
const { act } = TestRenderer;

jest.mock("react-native-purchases", () => ({
  __esModule: true,
  default: {},
  PURCHASES_ERROR_CODE: jest.requireActual(
    "@revenuecat/purchases-typescript-internal/dist/errors",
  ).PURCHASES_ERROR_CODE,
}));

jest.mock("../../stores/user", () => ({
  useUserStore: (pick: (s: { user: { id: string } }) => unknown) =>
    pick({ user: { id: "user-1" } }),
}));

import { useOpenCheckouts, type OpenCheckoutsState } from "../useOpenCheckouts";
import { clearOpenCheckout, saveOpenCheckout } from "../../services/openCheckout";
import {
  __resetPendingForTests,
  checkoutStartedNow,
  clearProgramPending,
  markJustOwned,
  markProgramPending,
  notifyPurchasesMayHaveChanged,
} from "../../services/purchaseSettlement";

function Probe({ seen }: { seen: OpenCheckoutsState[] }) {
  seen.push(useOpenCheckouts());
  return null;
}

const last = (seen: OpenCheckoutsState[]) => seen[seen.length - 1];
const flush = () => act(async () => {
  await new Promise((r) => setTimeout(r, 0));
});

beforeEach(async () => {
  __resetPendingForTests();
  await AsyncStorage.clear();
});

describe("useOpenCheckouts", () => {
  it("follows a record from open to cleared", async () => {
    const seen: OpenCheckoutsState[] = [];
    await act(async () => {
      TestRenderer.create(<Probe seen={seen} />);
    });
    expect(last(seen).open).toEqual({});

    await act(async () => {
      await saveOpenCheckout(
        checkoutStartedNow(
          { userId: "user-1", catalogKey: "panic", intentId: "i1", productId: "sw.tier.999" },
          Date.now(),
        ),
      );
    });
    await flush();
    expect(last(seen).open).toEqual({ panic: "pending" });

    await act(async () => {
      await clearOpenCheckout("panic");
    });
    await flush();
    expect(last(seen).open).toEqual({});
  });

  it("follows the session latch, and reports programs just owned", async () => {
    const seen: OpenCheckoutsState[] = [];
    await act(async () => {
      TestRenderer.create(<Probe seen={seen} />);
    });
    await act(async () => {
      markProgramPending("dating", "unclear");
    });
    await flush();
    expect(last(seen).open).toEqual({ dating: "pending" });

    await act(async () => {
      clearProgramPending("dating");
      markJustOwned("dating");
    });
    await flush();
    expect(last(seen)).toEqual({ open: {}, justOwned: ["dating"] });
  });

  it("reads again when purchases may have changed", async () => {
    const seen: OpenCheckoutsState[] = [];
    await act(async () => {
      TestRenderer.create(<Probe seen={seen} />);
    });
    const before = seen.length;
    await act(async () => {
      notifyPurchasesMayHaveChanged();
    });
    await flush();
    expect(seen.length).toBeGreaterThan(before);
  });
});
