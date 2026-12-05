# Long Tail Research

A Solana research desk. It turns CoinGecko on-chain pool data into a short finding you can read, export, and post: what stands out, which field it came from, and what the number cannot prove. It does not recommend trades.

Live site: https://long-tail-research.onrender.com

## Run locally

Node.js 18 or newer. No packages to install.

```bash
npm start
```

Open http://127.0.0.1:4173. With no API key, the desk loads an **illustrative sample**. Token names in that sample are real. The prices, reserves, holder shares, and pool-age counts are made up, and the page says so. Live figures replace the sample only after CoinGecko answers. The two are never mixed.

```bash
npm test
```

## Configure live CoinGecko data

Copy `.env.example` to a local env file or set the variables in the shell. Do not commit a real key. The browser never receives it.

| Variable | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | Server-only key. |
| `COINGECKO_API_PLAN` | `demo` (default), `pro`, `analyst`, or `lite`. Demo uses `api.coingecko.com` and `x-cg-demo-api-key`. The others use `pro-api.coingecko.com` and `x-cg-pro-api-key`. |
| `SOLANA_RPC_URL` | Optional public JSON-RPC for read-only balances. Defaults to `https://api.mainnet-beta.solana.com`. |
| `PUBLIC_BASE_URL` | Optional origin used in Blink icon links. Defaults to the request host. |
| `HOST` / `PORT` | Bind address. Render sets `PORT` and this repo sets `HOST=0.0.0.0`. |

`render.yaml` declares `COINGECKO_API_KEY` with `sync: false` and does not set `COINGECKO_API_PLAN`, so a Blueprint sync will not overwrite either value in the dashboard. For this service's Pro key, set `COINGECKO_API_PLAN=pro` in the Render environment.

List responses are cached for about a minute and candles for a few minutes, and a stale copy is served if CoinGecko rate-limits a refresh. On the Demo plan, holder rows are the supply distribution from token info. Wallet-level top holders are used on Analyst and above, and the panel stays empty rather than mixing in sample figures when that call is missing. Megafilter and Coin Insights need Analyst or above. If megafilter is rejected, the age study says so and uses new pools.

Megafilter and Coin Insights need an Analyst plan or above. On a plan that rejects megafilter, the age study falls back to new pools and says so on the page.

## How CoinGecko API is used

The Node server proxies these calls. The key stays in the request header and is never written into a response. Trending, top, and new pools are loaded together and merged, so one list failing does not hide the others.

| What you see | Endpoint |
| --- | --- |
| Search by name, symbol, or mint | `GET /onchain/search/pools` |
| Trending, new, and top Solana pools | `GET /onchain/networks/solana/trending_pools`, `.../new_pools`, `.../pools` |
| Pool-age study | `GET /onchain/pools/megafilter` (`pool_created_hour_min` / `pool_created_hour_max`, `sort=pool_created_at_desc`). Fallback: `GET /onchain/networks/solana/new_pools` |
| Daily candles | `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` |
| Top addresses | `GET /onchain/networks/solana/tokens/{token}/top_holders` |
| Price on a wallet mint | `GET /onchain/networks/solana/tokens/{token}` |
| GT score, mint and freeze authority, holder distribution | `GET /onchain/networks/solana/tokens/{token}/info` |
| Coin Insights, labeled as CoinGecko’s AI note | `GET /insights?coin_id=` |

Each finding names the field (`volume_usd.h24`, `reserve_in_usd`, `transactions.h24.buyers`, `holders[].percentage`, `pool_created_at`) next to the sentence that uses it.

The age study asks how many **listed** pools in each age band still have at least $10,000 of reserve, and how many still traded at least $1,000 in 24 hours. Each band is the newest page CoinGecko returned (up to 20 pools), not every pool ever created. Pools that dropped out of the index are missing, so this is not a death rate. “Launch-style venue” is a name match on the DEX, not an official launchpad tag.

## How Solana is used

Nothing in this app moves funds.

- **Read-only wallet.** Phantom and other Wallet Standard wallets can connect. Long Tail reads the public address only. It does not request a signature. You can also paste a public address.
- **Balances.** The server calls Solana JSON-RPC `getBalance` and `getTokenAccountsByOwner` for the SPL Token program and Token-2022. That is a public read.
- **Blink.** `GET /brief/{mint}` (and `GET/POST /api/actions/brief/{mint}`) returns a Solana Action whose body is the same cited brief. The post response is `type: "completed"`. There is no `transaction` field. `actions.json` maps `/brief/*` to that route. Opening the path in a browser shows the desk.

## Screenshots

The desk, with the illustrative sample labeled:

![Research desk and the BONK finding](docs/screenshots/desktop-desk.png)

The cited finding, context that is not a rating, and the attribution line:

![Finding card with cited facts and CoinGecko attribution](docs/screenshots/desktop-finding.png)

The pool-age study, then the evidence table:

![Pool-age liquidity study](docs/screenshots/desktop-study.png)

The same finding on a phone:

![Mobile finding](docs/screenshots/mobile-finding.png)

## Built from 1 December

The repository history starts on 3 December 2026. That first desk could search Solana pools, chart daily OHLCV, show a holder snapshot, and fall back to a labeled sample. The CoinGecko key already stayed on the server.

This Analytics-track submission, built after that, adds:

- A cited finding that leads the page, with a PNG card, an X share intent, a CSV, and a copyable link.
- The pool-age liquidity study on megafilter, with an honest new-pools fallback.
- GT score, mint authority, freeze authority, and holder distribution as context. There is no buy, watch, or avoid score.
- Coin Insights, shown only as CoinGecko’s own note.
- Read-only wallet research and a Solana Action that serves the brief.
- Official CoinGecko and GeckoTerminal marks with the attribution-guide phrases.
- The light-first CoinGecko palette, an optional dark theme, and a mobile layout.

## A 3-minute demo

1. **0:00** Open the desk. Say the problem in one line: a pool can quote a price the liquidity cannot fill. Point at the sample pill if the key is absent, or the live pill if it is set.
2. **0:25** Read the BONK finding out loud: 24-hour volume is larger than the reserve. Point at the field names under the number, then the caveat: volume is a flow, reserve is a snapshot, liquidity is not an exit price.
3. **0:55** Save the card and open Share to X. The post text is the finding, not a rating.
4. **1:20** Open context. GT score, mint, and freeze are labeled as GeckoTerminal’s fields. If Coin Insights loaded, say they are CoinGecko’s note, not Long Tail’s.
5. **1:45** Scroll to the study. “Of the pools CoinGecko still lists, how many still have $10k?” Say the missing-pools caveat in one sentence, and point at a launch-style venue.
6. **2:15** Connect a wallet, or paste a public address. Balances appear. Open one mint. Nothing was signed.
7. **2:40** Copy the Blink for that mint (`/brief/{mint}`). A wallet that unfurls it shows the same brief and does not ask for a transaction.
8. **2:55** End on “How to read this,” and the line Powered by CoinGecko under the finding.

Tag @coingecko_api and @superteam when you post the demo.

## Attribution

On-chain rows use “On-chain data provided by GeckoTerminal” plus the official GeckoTerminal lockup, linking to GeckoTerminal with `utm_source=longtailresearch`. The page also shows “Powered by CoinGecko” with the official CoinGecko lockup, linking to the API page. The marks are the brand-kit files, unaltered. Long Tail is not a partner of CoinGecko and is not endorsed by CoinGecko.

## Deploy

`render.yaml` is a Node web service. Connect the repo on Render and use the Blueprint, or keep the existing service pointed at this repo. Free instances sleep when idle, so the first visit after a pause can be slow. The page paints the labeled sample immediately, then swaps in live data when the key answers.
