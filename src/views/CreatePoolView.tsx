import { useState } from "react";
import { FactoryClient, Invoker } from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon } from "../components/Icons";
import { short } from "../lib/amounts";
import {
  transactionMessage,
  validPoolFee,
  validAssetId,
  distinctAssets,
} from "../lib/trading";
import { walletSigner } from "../lib/wallet";
import { ErrorNote } from "../components/States";
import { useToast } from "../components/Toasts";

export function CreatePoolView({
  chain,
  wallet,
  networkOk,
  connect,
  onCreated,
}: {
  chain: Chain;
  wallet: string;
  networkOk: boolean;
  connect: () => void;
  onCreated: (id: string) => void;
}) {
  const notify = useToast();
  const [tokenA, setTokenA] = useState("");
  const [tokenB, setTokenB] = useState("");
  const [fee, setFee] = useState("30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");

  const create = async () => {
    if (!wallet) return connect();
    if (!chain.config.factoryId || !chain.config.hookId) {
      setError("Set VITE_FACTORY_ID and VITE_HOOK_ID for this deployment.");
      return;
    }
    if (!validAssetId(tokenA)) {
      setError("First asset contract: invalid contract id.");
      return;
    }
    if (!validAssetId(tokenB)) {
      setError("Second asset contract: invalid contract id.");
      return;
    }
    if (!distinctAssets(tokenA, tokenB)) {
      setError("Both asset contracts are identical.");
      return;
    }
    const parsedFee = Number(fee);
    if (!validPoolFee(fee)) {
      setError("Enter a fee between 0 and 1,000 basis points (10%).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const signer = walletSigner(wallet, chain.config.network.passphrase);
      const invoker = Invoker.forNetwork(chain.config.network, signer, {
        factory: chain.config.factoryId,
        hook: chain.config.hookId,
      });
      const factory = new FactoryClient(
        chain.config.factoryId,
        chain.reader,
        invoker,
      );
      const result = await factory.createPool({
        tokenA,
        tokenB,
        hook: chain.config.hookId,
        feeBps: parsedFee,
      });
      setHash(result.hash);
      notify({
        tone: "success",
        title: "Pool created",
        detail: short(result.pool),
        links: [
          {
            label: "View transaction",
            href: explorerUrl(chain.config, "tx", result.hash),
          },
        ],
      });
      onCreated(result.pool);
    } catch (e) {
      const message = transactionMessage(e);
      setError(message);
      notify({ tone: "error", title: "Pool creation failed", detail: message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="form-layout">
      <div className="panel form-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">FACTORY</p>
            <h2>New pool parameters</h2>
          </div>
        </div>
        <label className="field">
          <span>First asset contract</span>
          <input
            value={tokenA}
            onChange={(e) => setTokenA(e.target.value)}
            placeholder="C..."
          />
        </label>
        <label className="field">
          <span>Second asset contract</span>
          <input
            value={tokenB}
            onChange={(e) => setTokenB(e.target.value)}
            placeholder="C..."
          />
        </label>
        <label className="field">
          <span>Pool fee, basis points (maximum 1,000)</span>
          <input
            type="number"
            min="0"
            max="1000"
            value={fee}
            onChange={(e) => setFee(e.target.value)}
          />
        </label>
        {error && <ErrorNote message={error} />}
        {hash && (
          <div className="success-card">
            <strong>Pool created</strong>
            <a
              href={explorerUrl(chain.config, "tx", hash)}
              target="_blank"
              rel="noreferrer"
            >
              View transaction <ArrowIcon size={14} />
            </a>
          </div>
        )}
        <button
          className="primary-button"
          disabled={
            busy || (Boolean(wallet) && !networkOk) || !tokenA || !tokenB
          }
          onClick={create}
        >
          {busy
            ? "Confirm in wallet"
            : wallet
              ? "Create pool"
              : "Connect wallet"}
        </button>
      </div>
      <aside className="preflight-column">
        <div className="preflight-card">
          <p className="eyebrow">HOOK</p>
          <h3>Authorized trading</h3>
          <p>
            {chain.config.hookId
              ? short(chain.config.hookId)
              : "Configure VITE_HOOK_ID"}
          </p>
          <p>
            A regulated pool must be authorized by the issuer before it can hold
            assets.
          </p>
        </div>
      </aside>
    </section>
  );
}
