import {
  Invoker,
  PoolClient,
  Router,
  diagnoseSwap,
  minAmountOut,
  type Diagnosis,
  type Route,
  type SwapQuote,
} from "@permitswap/sdk";
import type { Chain } from "../chain";
import type { PoolView } from "./pools";
import { SLIPPAGE_BPS, minimumReceived } from "./trading";
import { walletSigner } from "./wallet";

export interface SwapOutcome {
  hashes: string[];
  amountOut: bigint;
  quoted: bigint;
}

function invokerFor(chain: Chain, wallet: string, pool: PoolView) {
  return Invoker.forNetwork(
    chain.config.network,
    walletSigner(wallet, chain.config.network.passphrase),
    {
      pool: pool.id,
      hook: pool.config.hook,
      lpToken: pool.config.lpToken,
    },
  );
}

export async function swapInPool(
  chain: Chain,
  pool: PoolView,
  wallet: string,
  tokenIn: string,
  amountIn: bigint,
  quote: SwapQuote,
  onDiagnosis: (check: Diagnosis) => void,
  slippageBps: number = SLIPPAGE_BPS,
): Promise<SwapOutcome> {
  const check = await diagnoseSwap(chain.reader, pool.id, {
    sender: wallet,
    recipient: wallet,
    tokenIn,
  });
  onDiagnosis(check);
  if (!check.ok)
    throw new Error(
      "Authorization changed. Review the pre-flight details before signing.",
    );
  const result = await new PoolClient(
    pool.id,
    chain.reader,
    invokerFor(chain, wallet, pool),
  ).swap({
    tokenIn,
    amountIn,
    recipient: wallet,
    minOut: minAmountOut(quote.amountOut, slippageBps),
  });
  return {
    hashes: [result.hash],
    amountOut: result.amountOut,
    quoted: quote.amountOut,
  };
}

export async function swapAlongRoute(
  chain: Chain,
  pools: PoolView[],
  pool: PoolView,
  wallet: string,
  route: Route,
  slippageBps: number = SLIPPAGE_BPS,
): Promise<SwapOutcome> {
  for (const hop of route.hops) {
    const check = await diagnoseSwap(chain.reader, hop.pool, {
      sender: wallet,
      recipient: wallet,
      tokenIn: hop.tokenIn,
    });
    if (!check.ok)
      throw new Error(
        check.problems.map((problem) => problem.message).join(" "),
      );
  }
  const router = new Router(
    chain.reader,
    pools.map((item) => item.id),
  );
  const result = await router.swap(invokerFor(chain, wallet, pool), route, {
    slippageBps,
    recipient: wallet,
  });
  return {
    hashes: result.hashes,
    amountOut: result.amountOut,
    quoted: route.amountOut,
  };
}
