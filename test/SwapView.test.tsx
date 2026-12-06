import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SwapView } from "../src/views/SwapView";

// stub freighter
vi.mock("@stellar/freighter-api", () => ({
  isConnected: vi.fn().mockResolvedValue({ isConnected: false }),
  getAddress: vi
    .fn()
    .mockResolvedValue({ address: "", error: "not connected" }),
  getNetwork: vi.fn().mockResolvedValue({ networkPassphrase: "" }),
}));

// stub the toast context (SwapView uses useToast inside ToastProvider)
vi.mock("../src/components/Toasts", () => ({
  useToast: () => vi.fn(),
  ToastProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// stub all hooks that make network calls
vi.mock("../src/lib/useSwapQuote", () => ({
  useSwapQuote: () => ({
    quote: null,
    diagnosis: null,
    error: "",
    setDiagnosis: vi.fn(),
    setError: vi.fn(),
  }),
}));
vi.mock("../src/lib/useRoute", () => ({
  useRoute: () => ({ route: null, loading: false, error: "" }),
}));

import React from "react";
import type { Chain } from "../src/chain";
import type { PoolView } from "../src/lib/pools";

const mockAssetA = { id: "CA", symbol: "USDC", name: "USD Coin", decimals: 7 };
const mockAssetB = { id: "CB", symbol: "EURC", name: "Euro Coin", decimals: 7 };

const mockPool: PoolView = {
  id: "POOL1",
  config: {
    tokenA: "CA",
    tokenB: "CB",
    lpToken: "LP1",
    hook: "HOOK1",
    feeBps: 30,
  },
  reserveA: 1_000_000_000n,
  reserveB: 900_000_000n,
  cleared: true,
  assets: [mockAssetA, mockAssetB],
};

const mockReader = {
  call: vi.fn().mockResolvedValue(0n),
} as unknown as Chain["reader"];

const mockChain: Chain = {
  config: {
    network: {
      name: "testnet",
      rpcUrl: "https://soroban-testnet.stellar.org",
      passphrase: "Test SDF Network ; September 2015",
    },
    factoryId: "FACTORY1",
    hookId: "HOOK1",
  },
  reader: mockReader,
} as unknown as Chain;

function renderSwap(wallet = "") {
  return render(
    <SwapView
      chain={mockChain}
      pools={[mockPool]}
      selectedPool="POOL1"
      setSelectedPool={vi.fn()}
      wallet={wallet}
      networkOk={Boolean(wallet)}
      connect={vi.fn()}
      refresh={vi.fn()}
    />,
  );
}

describe("SwapView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows connect button when no wallet", () => {
    renderSwap();
    expect(
      screen.getByRole("button", { name: /connect wallet to swap/i }),
    ).toBeInTheDocument();
  });

  it("shows the swap form when wallet is connected", () => {
    renderSwap("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF");
    // multiple inputs with this label exist (one per swap direction section)
    const inputs = screen.getAllByLabelText(/amount to pay/i);
    expect(inputs.length).toBeGreaterThan(0);
  });

  it("shows field error when swap is submitted with no amount", () => {
    renderSwap("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF");
    // primary submit button is the last one with this accessible name
    const btns = screen.getAllByRole("button", { name: /swap assets/i });
    fireEvent.click(btns[btns.length - 1]!);
    expect(screen.getByText(/enter an amount to swap/i)).toBeInTheDocument();
  });

  it("submit button is enabled with empty amount (validation on submit)", () => {
    renderSwap("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF");
    const btns = screen.getAllByRole("button", { name: /swap assets/i });
    expect(btns[btns.length - 1]).not.toBeDisabled();
  });
});
