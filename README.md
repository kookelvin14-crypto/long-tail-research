# Long Tail Research

I got tired of seeing a Solana pool price treated like an exit. Long Tail is the desk I use before I repeat a number. It pulls CoinGecko on-chain data and writes a short finding: what stands out, which field it came from, and what that figure cannot prove.

It does not recommend trades. I'm Kelvin, @PhorvaGuard.

Live site: https://long-tail-research.onrender.com

## Run locally

Node 18 or newer. Nothing to install.

```bash
npm start
```

Open http://127.0.0.1:4173. No API key, and you get an **illustrative sample**. The token names in that sample are real. The prices, reserves, holder shares, and pool-age counts are made up, and the page says so. Live numbers only show up after CoinGecko answers. I don't mix the two.

```bash
npm test
```

## Configure live CoinGecko data

Copy `.env.example` if you want live data on your machine. Don't commit a real key. The browser never receives it.

| Variable | Purpose |
| --- | --- |
| `COINGECKO_API_KEY` | Server-only key. |
| `COINGECKO_API_PLAN` | `demo` if you leave it unset. `pro`, `analyst`, and `lite` use `pro-api.coingecko.com` with `x-cg-pro-api-key`. Demo uses `api.coingecko.com` and `x-cg-demo-api-key`. |
| `SOLANA_RPC_URL` | Optional. Public JSON-RPC for read-only balances. Defaults to `https://api.mainnet-beta.solana.com`. |
| `PUBLIC_BASE_URL` | Optional origin for Blink icon links. Defaults to whatever host the request came in on. |
| `HOST` / `PORT` | Bind address. Render sets `PORT`. This repo sets `HOST=0.0.0.0`. |

`render.yaml` lists `COINGECKO_API_KEY` with `sync: false` and does not set `COINGECKO_API_PLAN`. A Blueprint sync won't overwrite either one in the dashboard. The live service is on a Pro key, so I set `COINGECKO_API_PLAN=pro` there myself.

Lists sit in cache for about a minute. Candles for a few minutes. If CoinGecko rate-limits a refresh, the server serves the stale copy and says so. On Demo, holder rows are the supply distribution from token info. Analyst and above get wallet-level top holders. If that call is missing I leave the panel empty instead of pasting sample figures next to live ones.

Megafilter and Coin Insights need Analyst or above. If the plan rejects megafilter, the age study says so and uses new pools.

## How CoinGecko API is used

The Node server proxies these. The key stays in the request header and never comes back in a response. Trending, top, and new pools load together. If one list fails, the others still show.

| What you see | Endpoint |
| --- | --- |
| Search by name, symbol, or mint | `GET /onchain/search/pools` |
| Trending, new, and top Solana pools | `GET /onchain/networks/solana/trending_pools`, `.../new_pools`, `.../pools` |
| Pool-age study | `GET /onchain/pools/megafilter` (`pool_created_hour_min` / `pool_created_hour_max`, `sort=pool_created_at_desc`). Fallback: `GET /onchain/networks/solana/new_pools` |
| Daily candles | `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` |
| Top addresses | `GET /onchain/networks/solana/tokens/{token}/top_holders` |
| Price on a wallet mint | `GET /onchain/networks/solana/tokens/{token}` |
| GT score, mint and freeze authority, holder distribution | `GET /onchain/networks/solana/tokens/{token}/info` |
| Coin Insights, labeled as CoinGecko's AI note | `GET /insights?coin_id=` |

Each finding names the field next to the sentence. The ones I cite most are `volume_usd.h24`, `reserve_in_usd`, `transactions.h24.buyers`, `holders[].percentage`, and `pool_created_at`.

The age study asks a narrow question. Of the pools CoinGecko still lists in each age band, how many still have at least $10,000 of reserve, and how many still traded at least $1,000 in 24 hours? Each band is the newest page they returned (up to 20 pools), not every pool that ever existed. Pools that fell out of the index are missing, so this is not a death rate. "Launch-style venue" just means the DEX name matched a launch brand I know. It is not an official launchpad tag.

## How Solana is used

Nothing here moves funds.

- Read-only wallet. Phantom and other Wallet Standard wallets can connect. I only read the public address. No signature. You can paste a public address instead.
- Balances. The server calls Solana JSON-RPC `getBalance` and `getTokenAccountsByOwner` for the SPL Token program and Token-2022. Public read.
- Blink. `GET /brief/{mint}` (and `GET/POST /api/actions/brief/{mint}`) returns a Solana Action with the same brief. The post response is `type: "completed"`. There is no `transaction` field. `actions.json` maps `/brief/*` to that route. Open it in a browser and you get the desk.

## Screenshots

The desk, sample still labeled:

![Research desk and the BONK finding](docs/screenshots/desktop-desk.png)

The finding, the context panel, and the attribution line:

![Finding card with cited facts and CoinGecko attribution](docs/screenshots/desktop-finding.png)

The pool-age study, then the table:

![Pool-age liquidity study](docs/screenshots/desktop-study.png)

Same finding on a phone:

![Mobile finding](docs/screenshots/mobile-finding.png)

## Built from 1 December

Git history on this repo starts 3 December 2026. That first version could search Solana pools, chart daily OHLCV, show a holder snapshot, and fall back to a labeled sample. The key was already server-side.

What I added after that, for the Analytics track:

- A cited finding at the top of the page. PNG card, X share, CSV, copyable link.
- The pool-age study on megafilter, with a new-pools fallback when the plan says no.
- GT score, mint authority, freeze authority, and holder distribution as context. No buy, watch, or avoid score.
- Coin Insights, only as CoinGecko's note.
- Read-only wallet research and a Solana Action that serves the brief.
- The official CoinGecko and GeckoTerminal marks, with the attribution phrases from their guide.
- Light theme by default, a dark theme if you want it, and a phone layout.

## A 3-minute demo

This is the path I use when I show it.

1. 0:00 Open the desk. One line: a pool can quote a price the liquidity cannot fill. Point at the sample pill if there's no key, or the live pill if there is.
2. 0:25 Read the BONK finding out loud. On the sample, 24-hour volume is larger than the reserve. Point at the field name under the number. Then the caveat: volume is a flow, reserve is a snapshot, liquidity is not an exit price.
3. 0:55 Save the card and hit Share to X. The text is the finding, not a rating.
4. 1:20 Open context. GT score, mint, and freeze are GeckoTerminal's fields. If a Coin Insight loaded, say it's theirs, not mine.
5. 1:45 Scroll to the study. "Of the pools CoinGecko still lists, how many still have $10k?" Say the missing-pools caveat. Point at a launch-style venue.
6. 2:15 Connect a wallet, or paste a public address. Balances show up. Open one mint. Nothing was signed.
7. 2:40 Copy the Blink (`/brief/{mint}`). A wallet that unfurls it shows the same brief and does not ask for a transaction.
8. 2:55 Stop on "How to read this" and the Powered by CoinGecko line under the finding.

Tag @coingecko_api and @superteam if you post it.

## Attribution

Next to on-chain numbers I use "On-chain data provided by GeckoTerminal" and the official GeckoTerminal lockup. The link goes to GeckoTerminal with `utm_source=longtailresearch`. The page also says "Powered by CoinGecko" next to the official CoinGecko lockup, linking to their API page. Those files are from the brand kit. I didn't recolor them. Long Tail is not a CoinGecko partner and they haven't endorsed this.

## Deploy

`render.yaml` is a Node web service. Point the existing Render service at this repo, or make a Blueprint from the file. Free instances sleep. First hit after a nap is slow. The page shows the labeled sample right away, then swaps in live data once the key answers.
