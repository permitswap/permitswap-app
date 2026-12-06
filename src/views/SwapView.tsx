import { useEffect, useState } from "react";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import type { Chain } from "../chain";
import { ArrowIcon, GearIcon } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { explorerUrl } from "../config";
import { RouteAssets } from "../components/RouteAssets";
import { RoutePanel } from "../components/RoutePanel";
import { EmptyState, ErrorNote } from "../components/States";
import { SwapDetails } from "../components/SwapDetails";
import { SwapQuoteGrid } from "../components/SwapQuoteGrid";
import { SwapResult } from "../components/SwapResult";
import { parseUnits, units } from "../lib/amounts";
import type { PoolView } from "../lib/pools";
import { routeAssets } from "../lib/routing";
import { swapAlongRoute, swapInPool, type SwapOutcome } from "../lib/swap";
import {
  swapButtonLabel,
  swapDisabled,
  transactionMessage,
} from "../lib/trading";
import { useRoute } from "../lib/useRoute";
import { useSwapQuote } from "../lib/useSwapQuote";

const MIDDLE_ASSET_NOTE =
  "If the first transaction completed, check your wallet for the middle asset.";

const SLIPPAGE_KEY = "permitswap.slippage";

function loadSlippage(): number {
  try {
    const v = localStorage.getItem(SLIPPAGE_KEY);
    if (v) {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 0 && n <= 1000) return n;
    }
  } catch {}
  return 50;
}

export function SwapView({
  chain,
  pools,
  selectedPool,
  setSelectedPool,
  wallet,
  networkOk,
  connect,
  refresh,
}: {
  chain: Chain;
  pools: PoolView[];
  selectedPool: string;
  setSelectedPool: (id: string) => void;
  wallet: string;
  networkOk: boolean;
  connect: () => void;
  refresh: () => void;
}) {
  const notify = useToast();
  const pool = pools.find((item) => item.id === selectedPool) ?? pools[0];
  const [direction, setDirection] = useState(0);
  const [automatic, setAutomatic] = useState(false);
  const [autoIn, setAutoIn] = useState("");
  const [autoOut, setAutoOut] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SwapOutcome | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ amountIn?: string }>({});
  const [impactConfirmed, setImpactConfirmed] = useState(false);
  const [slippageBps, setSlippageBpsState] = useState<number>(loadSlippage);
  const [showSlippage, setShowSlippage] = useState(false);
  const [customSlippage, setCustomSlippage] = useState("");
  const [inBalance, setInBalance] = useState<bigint | null>(null);
  const { quote, diagnosis, error, setDiagnosis, setError } = useSwapQuote(
    chain,
    pool,
    direction,
    amount,
    wallet,
    automatic,
  );
  const assets = routeAssets(pools);
  const inId =
    automatic && autoIn ? autoIn : (pool?.assets[direction]?.id ?? "");
  const outId =
    automatic && autoOut
      ? autoOut
      : (pool?.assets[direction === 0 ? 1 : 0]?.id ?? "");
  const routeState = useRoute(
    chain,
    pools,
    inId,
    outId,
    amount,
    wallet,
    automatic,
  );

  const setSlippage = (bps: number) => {
    setSlippageBpsState(bps);
    try {
      localStorage.setItem(SLIPPAGE_KEY, String(bps));
    } catch {}
  };

  // fetch input token balance when wallet or token changes
  useEffect(() => {
    if (!wallet || !inId) {
      setInBalance(null);
      return;
    }
    let active = true;
    chain.reader
      .call(inId, "balance", [new Address(wallet).toScVal()])
      .then((v) => {
        if (active && typeof v === "bigint") setInBalance(v);
      })
      .catch(() => {
        if (active) setInBalance(null);
      });
    return () => {
      active = false;
    };
  }, [wallet, inId, chain.reader]);

  if (!pool)
    return (
      <EmptyState
        title="Your market starts here"
        text={
          "Connect a factory in your configuration to discover permissioned " +
          "pools, or create one when your deployment is ready."
        }
      />
    );

  const inAsset =
    assets.find((asset) => asset.id === inId) ?? pool.assets[direction]!;
  const outAsset =
    assets.find((asset) => asset.id === outId) ??
    pool.assets[direction === 0 ? 1 : 0]!;
  const route = routeState.route;
  const displayQuote = automatic ? route : quote;

  const pickPool = (id: string) => {
    setSelectedPool(id);
    setResult(null);
  };

  const execute = async () => {
    if (!wallet) return connect();
    // field-level validation
    const errors: { amountIn?: string } = {};
    if (!amount || Number(amount) <= 0) {
      errors.amountIn = "Enter an amount to swap.";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setBusy(true);
    setError("");
    setResult(null);
    try {
      if (!displayQuote) throw new Error("Wait for a current quote.");
      const outcome =
        automatic && route
          ? await swapAlongRoute(chain, pools, pool, wallet, route, slippageBps)
          : await swapInPool(
              chain,
              pool,
              wallet,
              inAsset.id,
              parseUnits(amount),
              quote!,
              setDiagnosis,
              slippageBps,
            );
      setResult(outcome);
      notify({
        tone: "success",
        title: "Swap confirmed",
        detail: `Received ${units(outcome.amountOut, outAsset.decimals, 7)} ${outAsset.symbol}`,
        links: outcome.hashes.map((hash, index) => ({
          label: `Transaction ${index + 1}`,
          href: explorerUrl(chain.config, "tx", hash),
        })),
      });
      refresh();
    } catch (e) {
      const message = transactionMessage(e);
      const full =
        automatic && route?.hops.length === 2
          ? `${message} ${MIDDLE_ASSET_NOTE}`
          : message;
      setError(full);
      notify({ tone: "error", title: "Swap failed", detail: full });
    } finally {
      setBusy(false);
    }
  };

  const fee =
    automatic && route
      ? route.hops.map((hop) => `${hop.feeBps / 100}%`).join(" + ")
      : `${(quote?.feeBps ?? 0) / 100}%`;

  const slippageLabel = `${slippageBps / 100}%`;

  return (
    <section className="trade-layout">
      <div className="trade-column">
        <div className="panel swap-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">CONTRACT</p>
              <h2>Swap assets</h2>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <button
                className="icon-button"
                onClick={() => setShowSlippage((v) => !v)}
                aria-label={`Slippage tolerance: ${slippageLabel}`}
                title={`Slippage: ${slippageLabel}`}
                style={{ opacity: showSlippage ? 1 : 0.6 }}
              >
                <GearIcon size={16} />
              </button>
              <select
                aria-label="Pool"
                value={pool.id}
                onChange={(e) => pickPool(e.target.value)}
              >
                {pools.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.assets[0].symbol} / {item.assets[1].symbol}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {showSlippage && (
            <div className="slippage-row">
              <span className="slippage-label">Slippage tolerance</span>
              <div className="slippage-presets">
                {[10, 50, 100].map((bps) => (
                  <button
                    key={bps}
                    className={
                      slippageBps === bps ? "preset-btn active" : "preset-btn"
                    }
                    onClick={() => {
                      setSlippage(bps);
                      setCustomSlippage("");
                    }}
                  >
                    {bps / 100}%
                  </button>
                ))}
                <input
                  className="slippage-input"
                  type="number"
                  min="0"
                  max="10"
                  step="0.1"
                  placeholder="Custom %"
                  value={customSlippage}
                  onChange={(e) => {
                    setCustomSlippage(e.target.value);
                    const bps = Math.round(parseFloat(e.target.value) * 100);
                    if (!isNaN(bps) && bps >= 0 && bps <= 1000)
                      setSlippage(bps);
                  }}
                />
              </div>
            </div>
          )}

          <div className="segment-control" aria-label="Routing preference">
            <button
              className={!automatic ? "active" : ""}
              onClick={() => {
                setAutomatic(false);
                setResult(null);
              }}
            >
              Selected pool
            </button>
            <button
              className={automatic ? "active" : ""}
              onClick={() => {
                setAutomatic(true);
                setResult(null);
              }}
            >
              Best route
            </button>
          </div>
          {automatic && (
            <>
              <RouteAssets
                assets={assets}
                input={inId}
                output={outId}
                onInput={(id) => {
                  setAutoIn(id);
                  setResult(null);
                }}
                onOutput={(id) => {
                  setAutoOut(id);
                  setResult(null);
                }}
              />
              <RoutePanel
                chain={chain}
                route={route}
                loading={routeState.loading}
                error={routeState.error}
              />
            </>
          )}
          <label className="amount-box">
            <div className="amount-label-row">
              <span className="amount-label">You pay</span>
              {wallet && inBalance !== null && (
                <span className="balance-hint">
                  Balance: {units(inBalance, inAsset.decimals)} {inAsset.symbol}
                  <button
                    className="max-button"
                    onClick={() => {
                      setAmount(
                        units(inBalance, inAsset.decimals, inAsset.decimals),
                      );
                      setResult(null);
                    }}
                  >
                    MAX
                  </button>
                </span>
              )}
            </div>
            <div className="amount-row">
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setResult(null);
                  if (fieldErrors.amountIn) setFieldErrors({});
                }}
                placeholder="0.00"
                aria-label="Amount to pay"
              />
              <span className="asset-chip">
                <span className="asset-dot">{inAsset.symbol.slice(0, 1)}</span>
                {inAsset.symbol}
              </span>
            </div>
          </label>
          {fieldErrors.amountIn && (
            <span className="field-error">{fieldErrors.amountIn}</span>
          )}

          <button
            className="swap-direction"
            onClick={() => {
              if (automatic) {
                setAutoIn(outId);
                setAutoOut(inId);
                setResult(null);
              } else {
                setDirection((direction + 1) % 2);
                setResult(null);
              }
            }}
            aria-label="Reverse swap direction"
          >
            <ArrowIcon />
          </button>

          <div className="amount-box">
            <span className="amount-label">You receive</span>
            <div className="amount-row">
              <strong>
                {displayQuote
                  ? units(displayQuote.amountOut, outAsset.decimals)
                  : "0.00"}
              </strong>
              <span className="asset-chip">
                <span className="asset-dot">{outAsset.symbol.slice(0, 1)}</span>
                {outAsset.symbol}
              </span>
            </div>
          </div>

          {displayQuote && (
            <SwapQuoteGrid
              quote={displayQuote}
              fee={fee}
              inAsset={inAsset}
              outAsset={outAsset}
            />
          )}
          {error && <ErrorNote message={error} />}
          {result && (
            <SwapResult chain={chain} result={result} outAsset={outAsset} />
          )}

          {displayQuote && Number(displayQuote.priceImpactBps) > 200 && (
            <div
              className={
                Number(displayQuote.priceImpactBps) > 500
                  ? "impact-warning high"
                  : "impact-warning"
              }
            >
              <strong>
                Price impact:{" "}
                {(Number(displayQuote.priceImpactBps) / 100).toFixed(2)}%
              </strong>
              <span>
                {Number(displayQuote.priceImpactBps) > 500
                  ? "This trade will significantly move the market price."
                  : "Your trade will move the market."}
              </span>
              {Number(displayQuote.priceImpactBps) > 500 && (
                <label className="impact-confirm">
                  <input
                    type="checkbox"
                    checked={impactConfirmed}
                    onChange={(e) => setImpactConfirmed(e.target.checked)}
                  />
                  I understand and want to continue
                </label>
              )}
            </div>
          )}

          <button
            className="primary-button"
            disabled={
              busy ||
              (Boolean(wallet) &&
                (!networkOk ||
                  (Boolean(amount) &&
                    (automatic ? !route : !(diagnosis?.ok && quote))) ||
                  (displayQuote !== null &&
                    Number(displayQuote?.priceImpactBps) > 500 &&
                    !impactConfirmed)))
            }
            onClick={execute}
          >
            {swapButtonLabel({
              busy,
              connected: Boolean(wallet),
              blocked: !automatic && Boolean(diagnosis && !diagnosis.ok),
            })}
          </button>
        </div>
      </div>

      <SwapDetails
        chain={chain}
        pool={pool}
        inAsset={automatic ? pool.assets[0] : inAsset}
        outAsset={automatic ? pool.assets[1] : outAsset}
        diagnosis={diagnosis}
        wallet={wallet}
        automatic={automatic}
        route={route}
        failed={Boolean(error)}
      />
    </section>
  );
}
