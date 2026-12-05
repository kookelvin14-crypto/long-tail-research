# Design notes

## What this is

Long Tail is a Solana pool research page. You search, then you read a finding. The table is there so you can check the finding, not so the homepage looks like a terminal.

## Look

Light first. CoinGecko's published colors. Calm, lots of numbers, not a dark trading skin.

The finding card is the first thing. The pool table sits under it.

Header mark is mine. Where the data is, I put the official CoinGecko and GeckoTerminal lockups from their brand kit, unchanged, with "Powered by CoinGecko" and "On-chain data provided by GeckoTerminal". I don't recolor those, and I don't write anything that sounds like a partnership.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#FFFFFF` / `#F8FAFC` | Page background |
| Surface | `#FFFFFF` | Tables and cards |
| Text | `#0F172A` / `#334155` / `#64748B` | Primary, secondary, muted |
| Border | `#E2E8F0` | Lines |
| Gecko Green | `#4BCC00` | Buttons. Text on the button is Moon Night `#0D1217` |
| Up | `#00A83E` | Up moves only |
| Down | `#FF3A33` | Down moves only |
| Warning | `#FFDD33` | Sample notice only |
| Info | `#33C0FF` | Coin Insights marker only |
| Dark canvas | `#0D1217` | Dark theme background |

## Type

Inter, with a system sans fallback. Tabular numbers on values. Sentence case. Light theme is the default. On a phone, token, price, and 24h come first. The rest can scroll.

## Behavior I don't want to lose

- Search results are search results. They are not the whole market.
- The example set is labeled fictional. A missing field is a dash, not a guess.
- Theme and watchlist stay in local storage. Recent searches stay on this device. The selected pool goes in the URL.
- Token images come from the provider when they send an https URL. Otherwise a monogram.
- Focus rings, real table headers, `/` to focus search, reduced motion.
- The API key stays on the server.
