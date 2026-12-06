import { describe, expect, it } from "vitest";
import {
  assetContractMessage,
  CANCELLED_MESSAGE,
  minimumReceived,
  SLIPPAGE_BPS,
  slippagePercent,
  swapButtonLabel,
  swapDisabled,
  transactionMessage,
  validPoolFee,
  validAssetId,
  distinctAssets,
} from "../src/lib/trading";

describe("trade protection", () => {
  it("uses one slippage setting for the floor and display", () => {
    expect(SLIPPAGE_BPS).toBe(50);
    expect(slippagePercent).toBe(0.5);
    expect(minimumReceived(10_000n)).toBe(9_950n);
  });
  it("accepts only fee basis points within the contract limit", () => {
    for (const value of ["0", "30", "1000"])
      expect(validPoolFee(value)).toBe(true);
    for (const value of ["", "-1", "1001", "3.5", "no"])
      expect(validPoolFee(value)).toBe(false);
  });
  it("describes wallet rejections neutrally", () => {
    expect(transactionMessage(new Error("User declined"))).toBe(
      CANCELLED_MESSAGE,
    );
    expect(transactionMessage(new Error("Contract error #5"))).toBe(
      "The contract refused this transaction.",
    );
    expect(transactionMessage(new Error("Network unavailable"))).toBe(
      "Network unavailable",
    );
  });
  it("labels the swap button by what the user can do next", () => {
    const base = { busy: false, connected: true, blocked: false };
    expect(swapButtonLabel(base)).toBe("Swap assets");
    expect(swapButtonLabel({ ...base, connected: false })).toBe(
      "Connect wallet to swap",
    );
    expect(swapButtonLabel({ ...base, blocked: true })).toBe(
      "Trade not available",
    );
    expect(swapButtonLabel({ ...base, busy: true })).toBe("Confirm in wallet");
  });
  it("keeps the swap button off until a connected wallet is ready", () => {
    const ready = {
      busy: false,
      connected: true,
      networkOk: true,
      hasAmount: true,
      ready: true,
    };
    expect(swapDisabled(ready)).toBe(false);
    expect(swapDisabled({ ...ready, networkOk: false })).toBe(true);
    expect(swapDisabled({ ...ready, ready: false })).toBe(true);
    expect(swapDisabled({ ...ready, hasAmount: false })).toBe(true);
    expect(swapDisabled({ ...ready, busy: true })).toBe(true);
    expect(swapDisabled({ ...ready, connected: false, ready: false })).toBe(
      false,
    );
  });
  it("explains a missing trustline on issuer actions", () => {
    const message = assetContractMessage(
      new Error("HostError: Error(Contract, #13)"),
    );
    expect(message).toContain("no trustline");
    expect(assetContractMessage(new Error("User declined"))).toBe(
      CANCELLED_MESSAGE,
    );
    expect(assetContractMessage(new Error("Contract error #5"))).toBe(
      "The contract refused this transaction.",
    );
  });
  it("validates contract ids", () => {
    const valid = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";
    expect(validAssetId(valid)).toBe(true);
    expect(validAssetId("  " + valid + "  ")).toBe(true);
    expect(
      validAssetId("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4"),
    ).toBe(false);
    expect(validAssetId("not-a-contract")).toBe(false);
    expect(validAssetId("")).toBe(false);
  });
  it("checks if two asset ids are distinct", () => {
    const a = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";
    const b = "CBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC5";
    expect(distinctAssets(a, b)).toBe(true);
    expect(distinctAssets(a, a)).toBe(false);
    expect(distinctAssets(a, "  " + a + "  ")).toBe(false);
  });
});
