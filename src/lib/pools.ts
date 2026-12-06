import {
  listPools,
  poolCleared,
  poolConfig,
  poolReserves,
  type Calls,
  type PoolConfig,
} from "@permitswap/sdk";

export interface AssetMeta {
  id: string;
  symbol: string;
  name: string;
  decimals: number;
}

export interface PoolView {
  id: string;
  config: PoolConfig;
  reserveA: bigint;
  reserveB: bigint;
  cleared: boolean | null;
  assets: [AssetMeta, AssetMeta];
}

export function getPoolPrice(
  reserveA: bigint,
  reserveB: bigint,
  decimalsA: number,
  decimalsB: number,
): { priceAB: string; priceBA: string } | null {
  // Return null if either reserve is zero (empty pool)
  if (reserveA === 0n || reserveB === 0n) {
    return null;
  }

  // Calculate price with proper decimal scaling
  // priceAB = reserveB / reserveA adjusted for decimals
  // priceBA = reserveA / reserveB adjusted for decimals
  const scaleA = 10n ** BigInt(decimalsA);
  const scaleB = 10n ** BigInt(decimalsB);

  // Price of A in terms of B: how much B for 1 A
  // reserveB / scaleB divided by reserveA / scaleA = (reserveB * scaleA) / (reserveA * scaleB)
  const priceAB = (reserveB * scaleA) / (reserveA * scaleB);
  const priceBA = (reserveA * scaleB) / (reserveB * scaleA);

  // Format with reasonable precision
  const formatPrice = (price: bigint): string => {
    const whole = price / 10_000_000n;
    const fraction = price % 10_000_000n;
    if (fraction === 0n) return whole.toString();
    const fracStr = fraction.toString().padStart(7, "0").replace(/0+$/, "");
    return `${whole}.${fracStr}`;
  };

  return {
    priceAB: formatPrice(priceAB),
    priceBA: formatPrice(priceBA),
  };
}

export async function loadPools(
  reader: Calls,
  factory: string,
): Promise<PoolView[]> {
  const ids: string[] = [];
  for (let start = 0; ; start += 50) {
    const page = await listPools(reader, factory, start, 50);
    ids.push(...page);
    if (page.length < 50) break;
  }
  return Promise.all(
    ids.map(async (id): Promise<PoolView> => {
      const config = await poolConfig(reader, id);
      const [reserveA, reserveB] = await poolReserves(reader, id);
      const metadata = async (token: string): Promise<AssetMeta> => {
        const [symbol, name, decimals] = await Promise.all([
          reader.call(token, "symbol"),
          reader.call(token, "name"),
          reader.call(token, "decimals"),
        ]);
        return {
          id: token,
          symbol: String(symbol),
          name: String(name),
          decimals: Number(decimals),
        };
      };
      const [a, b, cleared] = await Promise.all([
        metadata(config.tokenA),
        metadata(config.tokenB),
        poolCleared(reader, config.hook, id).catch(() => null),
      ]);
      return { id, config, reserveA, reserveB, cleared, assets: [a, b] };
    }),
  );
}
