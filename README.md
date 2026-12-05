# permitswap-app

Web app for trading and providing liquidity in permitswap pools, the hookable AMM for regulated assets on Stellar. It talks to the chain through `permitswap-sdk` and a Freighter wallet, with no backend of its own.

Every screen shows the issuer authorization side of the story: who may trade, who may hold shares, and whether a pool is still waiting for the issuer to clear it. Numbers come from live contract reads and SDK quotes only. There are no charts, volume or TVL because nothing on chain provides them.

## Stack

Vite, React 19 and TypeScript. State is plain React. Tests run on Vitest and formatting on Prettier.

## Running it

The SDK is not published, it is linked from the sibling folder, so build it first:

```sh
cd ../permitswap-sdk && pnpm install && pnpm build
cd ../permitswap-app && pnpm install
pnpm dev
```

| Script | What it does |
|---|---|
| `pnpm dev` | dev server |
| `pnpm build` | typecheck, then production build into `dist/` |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest |
| `pnpm format` | Prettier over `src`, `scripts` and `test` |

## Configuration

Copy `.env.example` to `.env.local` and set what you need. Everything is read at build time.

| Variable | Meaning |
|---|---|
| `VITE_NETWORK` | `testnet` (default); other networks are not supported |
| `VITE_RPC_URL` | Soroban RPC endpoint, defaults to the public testnet one |
| `VITE_FACTORY_ID` | the factory pools are listed from |
| `VITE_HOOK_ID` | the hook new pools are created with |

A bad value shows up as a message on the page instead of a blank screen.

## What it does

- **Swap.** Pick a pool or let the router find the best route across pools. Shows the quote, fee, price impact and the minimum received, runs the authorization pre-flight before signing, and after the swap shows what was received next to what was quoted. A two-hop route is flagged as two transactions that are not atomic.
- **Liquidity.** Add and remove liquidity with the same quote and pre-flight. Shows your shares, your share of the pool and what they redeem for now, and sends shares to another address after checking the recipient.
- **Pools.** Every pool from the factory with its pair, fee, reserves and whether the issuer has cleared it.
- **Create pool.** Creates a pool through the factory for a pair, a hook and a fee.
- **Issuer console.** Authorize or revoke a wallet or a pool, and claw back. Only works when the connected wallet is the issuer.

The wallet must be on testnet. The app checks the wallet's network and keeps the submit buttons off until it matches. A signature the user cancels in the wallet is shown as a cancellation, not a failure.

## Layout

| Folder | What is in it |
|---|---|
| `src/views` | one file per screen |
| `src/components` | shared pieces such as the pre-flight card, quote grids and the notice |
| `src/lib` | amounts, pool loading, trading helpers, the wallet module and the hooks that fetch quotes |
| `scripts` | the testnet seed script |
| `test` | unit tests for the amount, wallet, pool, routing and trading code |

`DESIGN.md` explains the visual decisions. `NOTES.md` lists what the SDK is missing.

## Not verified yet

The pure code is tested and the pages render against a live factory. The signing flows (swap, liquidity, share transfer, pool creation, issuer actions) have not been run end to end through a real Freighter wallet. Run the seed script below, import the demo wallet and try them before relying on them.

## Seed a testnet deployment

The seed script needs Node 22.6 or newer, the built sibling SDK, the contract WASM
files from the sibling contracts repo, and access to Stellar testnet and Friendbot.
Run it from this directory:

```sh
node scripts/seed-testnet.ts
```

It creates and funds demo accounts, deploys the contracts, creates and authorizes
a pool, and deposits liquidity. It prints public contract IDs and saves the account
secrets in `.env.seed`, which is ignored by git. Treat that file as a password. The
script refuses to overwrite it; `--resume` uses the saved accounts for another
attempt and creates a fresh deployment. Copy the printed factory and hook values
into `.env.local` and restart the dev server.

In Freighter, switch to testnet and use its account import flow with the trader
secret from `.env.seed` to trade, or the issuer secret for issuer actions. Do not
paste either secret into the app or share the file. Testnet resets can invalidate
the deployment and accounts.

## License

This project is licensed under the Apache-2.0 License - see the [LICENSE](LICENSE.txt) file for more details.