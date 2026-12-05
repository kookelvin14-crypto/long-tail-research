# Design system

## Product

Long Tail is a Solana token and DEX pool research app. Its homepage helps analysts compare pools, then inspect a token's price history, market activity and holder context in an evidence brief.

## Visual direction

Light-first research desk, calm and numeric, using CoinGecko's published palette. The finding card leads. The pool table is evidence underneath it, not the homepage.

Keep Long Tail's own name and inline mark in the header. Where data is shown, place the official CoinGecko and GeckoTerminal combination marks from the brand kit, unaltered, with the guide phrases "Powered by CoinGecko" and "On-chain data provided by GeckoTerminal". Do not recolor the marks or imply a partnership.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#FFFFFF` / `#F8FAFC` | Page background, Moon Light and Moon Dust |
| Surface | `#FFFFFF` | Tables and cards |
| Text | `#0F172A` / `#334155` / `#64748B` | Primary, secondary, muted |
| Border | `#E2E8F0` | Rules and card outlines |
| Gecko Green | `#4BCC00` | Primary buttons, on Moon Night `#0D1217` text |
| Up | `#00A83E` | Positive movement only |
| Down | `#FF3A33` | Negative movement only |
| Warning | `#FFDD33` | Sample notice only |
| Info | `#33C0FF` | Coin Insights marker only |
| Dark canvas | `#0D1217` | Optional dark theme, Star Dust surfaces |

## Type and layout

Use Inter with system sans-serif fallbacks and tabular numerals for values. Keep surfaces flat, with thin borders, 8–12px corners, compact labels and clear spacing. The light theme is the default. Make the market table dense on desktop and prioritize token, price, 24-hour change and trend on mobile.

## Components and behavior

- Keep market summary, search, highlights, filters, sortable market rows and paging easy to scan.
- Show search-scoped pool facts as search results, never as a global market index.
- Label the example set as fictional. Use an em dash for missing provider fields.
- Keep the evidence brief, price and volume chart, observations, holder concentration and reading notes available from the results view.
- Persist theme and watchlist locally. Keep recent searches on this device and share selected pool context in the URL.
- Use real token image URLs returned by the provider when available, with a monogram fallback.
- Use inline SVG icons, visible focus rings, semantic table headers, keyboard search shortcut and reduced-motion support.
- Do not expose the API key. Provider credentials remain in the server environment.
