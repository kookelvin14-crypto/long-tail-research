# Design system

## Product

Long Tail is a Solana token and DEX pool research app. Its homepage helps analysts compare pools, then inspect a token's price history, market activity and holder context in an evidence brief.

## Visual direction

Use the familiar clarity of a bright, information-rich crypto market site as a reference. Keep Long Tail's own name and inline mark. Do not use CoinGecko logos, mascots or other brand artwork. Show a concise linked CoinGecko API source credit beside provider-backed data.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| Canvas | `#F7F8FA` | Page background |
| Surface | `#FFFFFF` | Tables and cards |
| Text | `#111827` | Primary text and headings |
| Secondary | `#596273` | Supporting labels |
| Border | `#E5E7EB` | Rules and card outlines |
| Green | `#4BCC00` | Primary action and positive movement |
| Dark green | `#267900` | Readable green text and links |
| Red | `#D93632` | Negative movement |
| Dark canvas | `#0D1217` | Optional dark theme |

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
