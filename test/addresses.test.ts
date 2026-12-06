import { describe, expect, it } from "vitest";
import { isAddress, isContractId } from "../src/lib/addresses";

describe("address validation", () => {
  it("validates account addresses", () => {
    const valid = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
    expect(isAddress(valid)).toBe(true);
    expect(isAddress("  " + valid + "  ")).toBe(true);
    expect(
      isAddress("CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4"),
    ).toBe(false);
    expect(isAddress("not-an-address")).toBe(false);
    expect(isAddress("")).toBe(false);
  });

  it("validates contract ids", () => {
    const valid = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";
    expect(isContractId(valid)).toBe(true);
    expect(isContractId("  " + valid + "  ")).toBe(true);
    expect(
      isContractId("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"),
    ).toBe(false);
    expect(isContractId("not-a-contract")).toBe(false);
    expect(isContractId("")).toBe(false);
  });
});
