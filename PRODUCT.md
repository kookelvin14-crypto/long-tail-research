# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Inferred for the first prototype: plain HTML, CSS, and JavaScript with a small Node.js server using built-in modules. The workspace was empty and no stack was selected.

## Users

The user asked for the product to serve all audiences discussed: independent crypto analysts and writers, Solana builders and data teams, and curious crypto users. The first workflow is to look up a Solana token and understand the evidence around its activity. Which audience to prioritize first remains open.

## Product Purpose

Long Tail Research helps people inspect Solana token activity, pool liquidity, and historical context, then share a brief that explains what the data shows and what it cannot prove.

## Positioning

An evidence brief with visible metric definitions and caveats, rather than a movers list or a black-box token score.

## Operating Context

The prototype is a web app. Users search by token name, symbol, or mint address and inspect pool evidence. The site operator configures `COINGECKO_API_KEY` in the server environment. The browser does not collect, store, or receive this credential.

## Capabilities and Constraints

- Solana is the first network.
- CoinGecko API data is core to the product. The initial data flow uses on-chain token and pool search and can show available volume, transaction, liquidity, and OHLCV data.
- Keep the API key in the deployment environment. Never hard-code, send it to the browser, or commit it.
- Demo figures must be clearly labeled as illustrative and must not look like live market data.
- The product explains observed data; it does not recommend trades or label tokens as safe or fraudulent.
- Historical holder data can be added when the API response and available key support it.

## Evidence on Hand

Public research and CoinGecko endpoint documentation informed the problem hypothesis. Live CoinGecko access is configured in the server environment when a key is present. Without a key, the desk shows a labeled illustrative sample and does not mix those figures with live ones.

## Product Principles

- Show source, time range, and metric definitions beside findings.
- Prefer comparisons and evidence over unexplained scores.
- Make the first read clear to newcomers while keeping details available for analysts.
- Mark missing or limited data instead of filling gaps with invented values.
