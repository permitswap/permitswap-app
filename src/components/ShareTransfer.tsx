import { useEffect, useState } from "react";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import { Invoker, diagnoseLpTransfer, type Diagnosis } from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { parseUnits, short } from "../lib/amounts";
import { transactionMessage } from "../lib/trading";
import { walletSigner } from "../lib/wallet";
import { ErrorNote } from "./States";
import { useToast } from "./Toasts";
import { isAddress, isContractId } from "../lib/addresses";

export function ShareTransfer({
  chain,
  pool,
  lpToken,
  wallet,
  networkOk,
  refresh,
}: {
  chain: Chain;
  pool: string;
  lpToken: string;
  wallet: string;
  networkOk: boolean;
  refresh: () => void;
}) {
  const notify = useToast();
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");
  const [busy, setBusy] = useState(false);

  const validRecipient =
    to.trim() !== "" && (isAddress(to) || isContractId(to));

  useEffect(() => {
    setDiagnosis(null);
    if (!wallet || !validRecipient) return;
    let active = true;
    const timer = window.setTimeout(() => {
      diagnoseLpTransfer(chain.reader, pool, { from: wallet, to })
        .then((check) => {
          if (active) {
            setDiagnosis(check);
            setError("");
          }
        })
        .catch(() => {
          if (active)
            setError("Enter a valid recipient address to check authorization.");
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [chain.reader, pool, wallet, to, validRecipient]);

  async function submit() {
    setBusy(true);
    setError("");
    setHash("");
    try {
      const value = parseUnits(amount);
      if (value <= 0n) throw new Error("Enter an amount greater than zero.");
      const check = await diagnoseLpTransfer(chain.reader, pool, {
        from: wallet,
        to,
      });
      setDiagnosis(check);
      if (!check.ok)
        throw new Error("Authorization changed. Review the reasons below.");
      const invoker = Invoker.forNetwork(
        chain.config.network,
        walletSigner(wallet, chain.config.network.passphrase),
        { pool, lpToken },
      );
      const result = await invoker.invoke(lpToken, "transfer", [
        new Address(wallet).toScVal(),
        new Address(to).toScVal(),
        nativeToScVal(value, { type: "i128" }),
      ]);
      setHash(result.hash);
      notify({
        tone: "success",
        title: "Shares sent",
        detail: `${amount} shares sent to ${short(to)}`,
        links: [
          {
            label: "View transaction",
            href: explorerUrl(chain.config, "tx", result.hash),
          },
        ],
      });
      refresh();
    } catch (e) {
      const message = transactionMessage(e);
      setError(message);
      notify({ tone: "error", title: "Transfer failed", detail: message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel form-panel transfer-panel">
      <p className="eyebrow">LP SHARES</p>
      <h2>Transfer shares</h2>
      <p>
        Both wallets must be authorized for both assets before shares can move.
      </p>
      <label className="field">
        <span>Recipient address</span>
        <input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="G... or C..."
        />
      </label>
      <label className="field">
        <span>Shares to send</span>
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          placeholder="0.00"
        />
      </label>
      {diagnosis && (
        <div
          className={
            diagnosis.ok ? "preflight-card approved" : "preflight-card blocked"
          }
        >
          <h3>
            {diagnosis.ok
              ? "Authorization checks passed"
              : "Transfer will be refused"}
          </h3>
          {diagnosis.problems.map((problem, index) => (
            <p key={index}>{problem.message}</p>
          ))}
        </div>
      )}
      {error && <ErrorNote message={error} />}
      {hash && (
        <p>
          <a
            href={explorerUrl(chain.config, "tx", hash)}
            target="_blank"
            rel="noreferrer"
          >
            View transfer
          </a>
        </p>
      )}
      <button
        className="primary-button"
        disabled={busy || !wallet || !networkOk || !diagnosis?.ok || !amount}
        onClick={submit}
      >
        {busy ? "Confirm in wallet" : "Send shares"}
      </button>
    </div>
  );
}
