import { useState } from "react";
import { Invoker, setAuthorization } from "@permitswap/sdk";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon } from "../components/Icons";
import { useToast } from "../components/Toasts";
import { ClawbackForm } from "../components/ClawbackForm";
import { short } from "../lib/amounts";
import type { PoolView } from "../lib/pools";
import { assetContractMessage } from "../lib/trading";
import { walletSigner } from "../lib/wallet";
import { ErrorNote } from "../components/States";
import { isAddress, isContractId } from "../lib/addresses";

export function IssuerView({
  chain,
  pools,
  wallet,
  networkOk,
  connect,
  refresh,
}: {
  chain: Chain;
  pools: PoolView[];
  wallet: string;
  networkOk: boolean;
  connect: () => void;
  refresh: () => void;
}) {
  const notify = useToast();
  const [asset, setAsset] = useState("");
  const [address, setAddress] = useState("");
  const [authorized, setAuthorized] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hash, setHash] = useState("");

  const validAddress =
    address.trim() !== "" && (isAddress(address) || isContractId(address));
  const validAsset = asset.trim() !== "" && isContractId(asset);

  const execute = async () => {
    if (!wallet) return connect();
    setBusy(true);
    setError("");
    setHash("");
    try {
      const signer = walletSigner(wallet, chain.config.network.passphrase);
      const invoker = Invoker.forNetwork(chain.config.network, signer);
      const result = await setAuthorization(
        invoker,
        asset,
        address,
        authorized,
      );
      setHash(result.hash);
      notify({
        tone: "success",
        title: authorized ? "Address authorized" : "Authorization revoked",
        detail: short(address),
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
      notify({ tone: "error", title: "Update failed", detail: message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="form-layout">
      <div>
        <div className="panel form-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">AUTHORIZED ISSUER</p>
              <h2>Update authorization</h2>
              <p>The connected wallet must be the issuer of this asset.</p>
            </div>
          </div>
          <label className="field">
            <span>Asset contract</span>
            <input
              value={asset}
              onChange={(e) => setAsset(e.target.value)}
              placeholder="C..."
            />
          </label>
          <label className="field">
            <span>Wallet or pool address</span>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="G... or C..."
            />
          </label>
          <div className="segment-control issuer-mode">
            <button
              className={authorized ? "active" : ""}
              onClick={() => setAuthorized(true)}
            >
              Authorize
            </button>
            <button
              className={!authorized ? "active" : ""}
              onClick={() => setAuthorized(false)}
            >
              Revoke
            </button>
          </div>
          {error && <ErrorNote message={error} />}
          {hash && (
            <div className="success-card">
              <strong>Authorization submitted</strong>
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
              busy ||
              (Boolean(wallet) && !networkOk) ||
              !validAsset ||
              !validAddress
            }
            onClick={execute}
          >
            {busy
              ? "Confirm in wallet"
              : wallet
                ? authorized
                  ? "Authorize address"
                  : "Revoke address"
                : "Connect issuer wallet"}
          </button>
        </div>
        <ClawbackForm
          chain={chain}
          wallet={wallet}
          networkOk={networkOk}
          refresh={refresh}
        />
      </div>
      <aside className="preflight-column">
        <div className="pool-summary">
          <p className="eyebrow">DISCOVERED POOLS</p>
          {pools.map((pool) => (
            <button
              className="pool-address-row"
              key={pool.id}
              onClick={() => setAddress(pool.id)}
            >
              <span>
                {pool.assets[0].symbol}/{pool.assets[1].symbol}
              </span>
              <strong>{short(pool.id)}</strong>
            </button>
          ))}
          {pools.length === 0 && <p>No pools loaded from the factory.</p>}
        </div>
      </aside>
    </section>
  );
}
