# Long Tail Research

A small research desk for Solana token activity. It combines pool search, an activity brief, a historical chart, and address concentration context. It does not give trade recommendations.

## Run locally

Requires Node.js 18 or newer. No packages need to be installed.

```powershell
npm start
```

Open `http://127.0.0.1:4173`. The illustrative demo works without an API key.

## Configure live CoinGecko data

The browser never asks for or receives an API key. `server.js` reads `COINGECKO_API_KEY` from the environment and proxies CoinGecko onchain (GeckoTerminal) requests through `/api/*`.

Without that variable, the page keeps the illustrative sample and the "Illustrative sample" label. With it, the same sections load Solana pools, search, daily candles, and token info, and the label changes to "Live data from CoinGecko".

Locally:

```powershell
$env:COINGECKO_API_KEY = "your-demo-key"
$env:COINGECKO_API_PLAN = "demo"   # optional; use "pro" for a Pro key
npm start
```

`COINGECKO_API_PLAN=demo` (the default) calls `https://api.coingecko.com/api/v3/onchain` with the `x-cg-demo-api-key` header. `COINGECKO_API_PLAN=pro` calls `https://pro-api.coingecko.com/api/v3/onchain` with `x-cg-pro-api-key`. Do not commit the key. `.env` is gitignored.

### Set the key on Render

1. Open the `long-tail-research` web service in the Render dashboard.
2. Go to **Environment**.
3. Add `COINGECKO_API_KEY`. Paste the Demo (or Pro) key as the value and leave it secret. `render.yaml` declares this variable with `sync: false`, so the Blueprint never stores a value in git.
4. For a Pro key, add `COINGECKO_API_PLAN` and set it to `pro`. Leave it unset, or set it to `demo`, for a Demo key. The Blueprint does not set this variable, so a later Blueprint sync will not overwrite it.
5. Save the changes. Render redeploys the service. The first request after idle on the free plan can be slow while the instance wakes.

Wallet-level top holders are an Analyst-plan (and above) endpoint. On the Demo plan the holder panel uses the supply distribution from token info when CoinGecko returns one, and otherwise stays empty with an unavailable note. It does not fill that gap with sample figures while live data is on.

## Deploy on Render

The repository includes a Render Blueprint for a free Node web service. Connect the source repository to Render and create a Blueprint from `render.yaml`. Render provides the public site address after deployment. Free services can spin down while idle, so the first visit after inactivity may take longer.

## Data notes

Live Solana figures come from CoinGecko's onchain API: trending, top, and new pools, pool search, daily pool OHLCV, and token info. The 24h volume in the header is the sum of reported 24h volume for the pools in the current view. Address concentration is not the same as person-level ownership. The server caches list responses for about a minute and candles for a few minutes so the Demo plan's rate limit is not spent on every refresh.

## Project notes

- `PRODUCT.md` records the product hypothesis and constraints.
- `DESIGN.md` records the interface direction and component language.
- The CoinGecko API key stays on the server and is never included in source files.
- Add **Data by CoinGecko API** attribution anywhere live CoinGecko data is shown.
