import { useState } from "react";
import { Invoker, clawback } from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { parseUnits, short } from "../lib/amounts";
import { assetContractMessage } from "../lib/trading";
import { walletSigner } from "../lib/wallet";
import { ErrorNote } from "./States";
import { useToast } from "./Toasts";
import { isAddress, isContractId } from "../lib/addresses";

export function ClawbackForm({
  chain,
  wallet,
  networkOk,
  refresh,
}: {
  chain: Chain;
  wallet: string;
  networkOk: boolean;
  refresh: () => void;
}) {
  const notify = useToast();
  const [asset, setAsset] = useState("");
  const [holder, setHolder] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");

  const validAsset = asset.trim() !== "" && isContractId(asset);
  const validHolder =
    holder.trim() !== "" && (isAddress(holder) || isContractId(holder));
  async function submit() {
    setBusy(true);
    setError("");
    setHash("");
    try {
      const value = parseUnits(amount);
      if (value <= 0n) throw new Error("Enter an amount greater than zero.");
      const invoker = Invoker.forNetwork(
        chain.config.network,
        walletSigner(wallet, chain.config.network.passphrase),
      );
      const result = await clawback(invoker, asset, holder, value);
      setHash(result.hash);
      notify({
        tone: "success",
        title: "Clawback confirmed",
        detail: `${amount} taken from ${short(holder)}`,
        links: [
          {
            label: "View transaction",
            href: explorerUrl(chain.config, "tx", result.hash),
          },
        ],
      });
      refresh();
    } catch (e) {
      const message = assetContractMessage(e);
      setError(message);
      notify({ tone: "error", title: "Clawback failed", detail: message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel form-panel transfer-panel">
      <p className="eyebrow">ISSUER ACTION</p>
      <h2>Claw back assets</h2>
      <p>
        Clawback cannot be undone. When assets are removed from a pool,
        liquidity providers share the loss.
      </p>
      <label className="field">
        <span>Asset contract</span>
        <input
          value={asset}
          onChange={(e) => setAsset(e.target.value)}
          placeholder="C..."
        />
      </label>
      <label className="field">
        <span>Holder or pool address</span>
        <input
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          placeholder="G... or C..."
        />
      </label>
      <label className="field">
        <span>Amount</span>
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          placeholder="0.00"
        />
      </label>
      {error && <ErrorNote message={error} />}
      {hash && (
        <p>
          <a
            href={explorerUrl(chain.config, "tx", hash)}
            target="_blank"
            rel="noreferrer"
          >
            View clawback
          </a>
        </p>
      )}
      <button
        className="primary-button"
        disabled={
          busy ||
          !wallet ||
          !networkOk ||
          !validAsset ||
          !validHolder ||
          !amount
        }
        onClick={submit}
      >
        {busy ? "Confirm in wallet" : "Claw back assets"}
      </button>
    </section>
  );
}
