# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Plain HTML, CSS, and JavaScript. A small Node server with the built-in modules. I didn't want a build step for this.

## Users

I made it for people who read Solana pool numbers and then repeat them: writers, builders, and anyone curious enough to check a mint. The job is the same. Look up a token and see what the data actually shows.

## Product Purpose

Long Tail lets me inspect Solana pool activity and then share a brief that says what the data shows and what it cannot prove.

## Positioning

An evidence brief with the definitions sitting next to the numbers. Not a movers list. Not a score that hides the inputs.

## Operating Context

Web app. Search by name, symbol, or mint, then read the pool. I put `COINGECKO_API_KEY` in the server environment. The browser never gets that key.

## Capabilities and Constraints

- Solana first.
- CoinGecko is the data. Pools, volume, transactions, liquidity, OHLCV, token info, and the age study.
- Key stays in the deployment environment. Don't hard-code it, don't send it to the browser, don't commit it.
- Sample figures are labeled. They should not look like a live print.
- I explain what was returned. I don't recommend a trade, and I don't call a token safe or a scam.
- Holder history only shows up when the API and the plan actually return it.

## Evidence on Hand

I started from public CoinGecko docs and from getting burned by thin pools. If a key is set, the desk uses live CoinGecko. If it isn't, you get a labeled sample. Those two don't get mixed.

## Product Principles

- Put the source and the definition next to the finding.
- Show a comparison. Don't hide it inside a score.
- A new reader should get the point. The field names are still there for me.
- If a field is missing, leave it missing.
