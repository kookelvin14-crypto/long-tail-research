# Long Tail Research

A small research desk for Solana token activity. It combines pool search, an activity brief, a historical chart, and address concentration context. It does not give trade recommendations.

## Run locally

Requires Node.js 18 or newer. No packages need to be installed.

```powershell
npm start
```

Open `http://127.0.0.1:4173`. The illustrative demo works without an API key.

## Configure live CoinGecko data

Set `COINGECKO_API_KEY` as a server environment variable. The browser has no API key field and never receives the key. Do not commit the key to source control. Live search shows a setup message until the server variable is configured.

On Render, add the secret in the service's environment settings when live market data is ready. The demo can be hosted without it.

## Deploy on Render

The repository includes a Render Blueprint for a free Node web service. Connect the source repository to Render and create a Blueprint from `render.yaml`. Render provides the public site address after deployment. Free services can spin down while idle, so the first visit after inactivity may take longer.

## Data notes

CoinGecko on-chain pool search supplies the market fields used in the pool table. The selected pool's daily OHLCV chart and token top-address snapshot load when available. Address concentration is not the same as person-level ownership.

## Project notes

- `PRODUCT.md` records the product hypothesis and constraints.
- `DESIGN.md` records the interface direction and component language.
- The CoinGecko API key stays on the server and is never included in source files.
- Add **Data by CoinGecko API** attribution anywhere live CoinGecko data is shown.
