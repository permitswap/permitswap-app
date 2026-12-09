import React, { useState } from "react";
import type { Chain } from "../chain";
import { explorerUrl } from "../config";
import { ArrowIcon } from "../components/Icons";
import { EmptyState } from "../components/States";
import { short, units } from "../lib/amounts";
import type { PoolView } from "../lib/pools";
import { getPoolPrice } from "../lib/pools";
export function PoolsView({
  chain,
  pools,
  loading,
  error,
  onSelect,
  refresh,
}: {
  chain: Chain;
  pools: PoolView[];
  loading: boolean;
  error: string;
  onSelect: (id: string) => void;
  refresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOrder>("default");

  const filtered = pools
    .filter((p) =>
      search
        ? p.id.toLowerCase().includes(search.toLowerCase()) ||
          p.assets[0].symbol.toLowerCase().includes(search.toLowerCase()) ||
          p.assets[1].symbol.toLowerCase().includes(search.toLowerCase())
        : true,
    )
    .sort((a, b) => {
      if (sort === "asc") return a.id.localeCompare(b.id);
      if (sort === "desc") return b.id.localeCompare(a.id);
      return 0;
    });

  return (
    <section>
      <div className="section-toolbar">
        <div>
          <p className="eyebrow">DISCOVER</p>
          <h2>
            {filtered.length} {filtered.length === 1 ? "pool" : "pools"} found
          </h2>
        </div>
        <button className="secondary-button" onClick={refresh}>
          Refresh
        </button>
      </div>

      <div className="pool-filters">
        <input
          className="pool-search"
          type="search"
          placeholder="Search by address or asset symbol"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search pools"
        />
        <select
          className="pool-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOrder)}
          aria-label="Sort pools"
        >
          <option value="default">Default order</option>
          <option value="asc">Address A to Z</option>
          <option value="desc">Address Z to A</option>
        </select>
      </div>

      {loading && (
        <div className="loading-card">
          Reading the factory and pool contracts...
        </div>
      )}
      {error && (
        <div className="inline-alert error">Could not read pools: {error}</div>
      )}
      {!loading && !error && pools.length === 0 && (
        <EmptyState
          title="No pools in this factory"
          text="Create the first pool or configure VITE_FACTORY_ID for an existing deployment."
        />
      )}
      {!loading && !error && pools.length > 0 && filtered.length === 0 && (
        <div className="inline-alert">No pools match your search.</div>
      )}
      <div className="pool-grid">
        {filtered.map((pool) => (
          <article className="pool-card" key={pool.id}>
            <div className="pool-card-top">
              <div className="asset-pair">
                <span className="asset-orb first">
                  {pool.assets[0].symbol.slice(0, 1)}
                </span>
                <span className="asset-orb second">
                  {pool.assets[1].symbol.slice(0, 1)}
                </span>
              </div>
              <span
                className={
                  pool.cleared === true
                    ? "mini-status clear"
                    : "mini-status waiting"
                }
              >
                {pool.cleared === true
                  ? "Cleared"
                  : pool.cleared === false
                    ? "Waiting"
                    : "Unknown"}
              </span>
            </div>
            <h3>
              {pool.assets[0].symbol} <span>/</span> {pool.assets[1].symbol}
            </h3>
            <p className="pool-name">
              {pool.assets[0].name} · {pool.assets[1].name}
            </p>
            <div className="reserve-grid">
              <div>
                <span>Reserve</span>
                <strong>
                  {units(pool.reserveA, pool.assets[0].decimals)}{" "}
                  {pool.assets[0].symbol}
                </strong>
              </div>
              <div>
                <span>Reserve</span>
                <strong>
                  {units(pool.reserveB, pool.assets[1].decimals)}{" "}
                  {pool.assets[1].symbol}
                </strong>
              </div>
            </div>
            <div className="pool-card-meta">
              <span>{pool.config.feeBps / 100}% fee</span>
              <a
                href={explorerUrl(chain.config, "contract", pool.config.hook)}
                target="_blank"
                rel="noreferrer"
              >
                Hook: {short(pool.config.hook)}
              </a>
            </div>
            <div className="pool-card-price">
              {(() => {
                const price = getPoolPrice(
                  pool.reserveA,
                  pool.reserveB,
                  pool.assets[0].decimals,
                  pool.assets[1].decimals,
                );
                if (!price) return <span>Price: —</span>;
                return (
                  <React.Fragment>
                    <span>1 {pool.assets[0].symbol} = {price.priceAB} {pool.assets[1].symbol}</span>
                    <span>1 {pool.assets[1].symbol} = {price.priceBA} {pool.assets[0].symbol}</span>
                  </React.Fragment>
                );
              })()}
            </div>
            <button className="card-action" onClick={() => onSelect(pool.id)}>
              Open pool <ArrowIcon />
            </button>
        ))}
      </div>
    </section>
  );
}
