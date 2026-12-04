const elements = {
  tokenQuery: document.querySelector("#token-query"),
  searchForm: document.querySelector("#search-form"),
  searchButton: document.querySelector("#search-button"),
  sampleButton: document.querySelector("#sample-button"),
  formMessage: document.querySelector("#form-message"),
  dataState: document.querySelector("#data-state"),
  demoBanner: document.querySelector("#demo-banner"),
  resultsCaption: document.querySelector("#results-caption"),
  resultsBody: document.querySelector("#results-body"),
  mobileResultsBody: document.querySelector("#mobile-results-body"),
  marketPools: document.querySelector("#market-pools"),
  marketVolume: document.querySelector("#market-volume"),
  marketUpdated: document.querySelector("#market-updated"),
  highlightContext: document.querySelector("#highlight-context"),
  highlightLists: [...document.querySelectorAll("[data-highlight-list]")],
  paginationCaption: document.querySelector("#pool-pagination-caption"),
  pageSize: document.querySelector("#page-size"),
  pagePrev: document.querySelector("#page-prev"),
  pageNext: document.querySelector("#page-next"),
  pageNumber: document.querySelector("#page-number"),
  dexFilter: document.querySelector("#dex-filter"),
  themeToggle: document.querySelector("#theme-toggle"),
  mobileMenuButton: document.querySelector("#mobile-menu-button"),
  mobileNav: document.querySelector("#mobile-nav"),
  watchlistCount: document.querySelector("#watchlist-count"),
  recentSection: document.querySelector("#recent-section"),
  recentTokens: document.querySelector("#recent-tokens"),
  briefSubtitle: document.querySelector("#brief-subtitle"),
  tokenHeading: document.querySelector("#token-heading-row"),
  measureStrip: document.querySelector("#measure-strip"),
  chartTitle: document.querySelector("#chart-title"),
  chartControls: document.querySelector("#chart-controls"),
  chartLegend: document.querySelector("#chart-legend"),
  chartFrame: document.querySelector("#chart-frame"),
  chartCaption: document.querySelector("#chart-caption"),
  chartFootnote: document.querySelector("#chart-footnote"),
  observations: document.querySelector("#observations"),
  ratioNote: document.querySelector("#ratio-note"),
  holdersContent: document.querySelector("#holders-content"),
  updatedAt: document.querySelector("#updated-at"),
  copyLink: document.querySelector("#copy-link"),
  downloadCsv: document.querySelector("#download-csv")
};

let pools = [];
let selectedIndex = 0;
let activePeriod = "h24";
let chartDays = 30;
let analyticsView = "price";
let isDemo = true;
let ohlcvRows = [];
let holderRows = [];
let currentUpdatedAt = "Demo figures are illustrative";
let pendingPoolAddress = "";
let activePoolFilter = "all";
let sortKey = "rank";
let sortDirection = "ascending";
let currentPage = 1;
let pageSize = 10;
const WATCHLIST_STORAGE_KEY = "long-tail-watchlist-v1";
const RECENT_STORAGE_KEY = "long-tail-recent-v1";
const THEME_STORAGE_KEY = "long-tail-theme-v1";
let watchlist = readStoredList(WATCHLIST_STORAGE_KEY);
let recentTokens = readStoredList(RECENT_STORAGE_KEY);
const API_BASE_URL = "https://long-tail-research.onrender.com";
const tokenLogoCache = new Map();
const tokenLogoRequests = new Map();

const demoPrices = [0.061, 0.062, 0.060, 0.064, 0.063, 0.066, 0.067, 0.065, 0.069, 0.071, 0.070, 0.073, 0.075, 0.073, 0.077, 0.078, 0.076, 0.079, 0.082, 0.080, 0.083, 0.082, 0.085, 0.087, 0.084, 0.086, 0.089, 0.087, 0.091, 0.093];

function makeDemoHistory() {
  const now = Math.floor(Date.now() / 1000);
  return demoPrices.map((price, index) => ({
    timestamp: now - (demoPrices.length - 1 - index) * 86400,
    open: price * 0.99,
    high: price * 1.035,
    low: price * 0.965,
    close: price,
    volume: 220000 + (index * 11700) + (Math.cos(index * 0.61) + 1) * 95000
  }));
}

function makeDemoPools() {
  const sharedHistory = makeDemoHistory();
  return [
    {
      id: "demo-pool-a",
      tokenName: "Bonk",
      symbol: "BONK",
      imageUrl: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg?1696527587",
      tokenAddress: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
      tokenSide: "base",
      poolAddress: "Sample pool address",
      poolName: "BONK / SOL",
      dexName: "Raydium",
      price: 0.093,
      priceChange: { h1: 1.8, h6: 4.1, h24: 6.4 },
      volume: { h1: 124000, h6: 792000, h24: 2864000 },
      reserve: 742000,
      transactions: {
        h1: { buys: 194, sells: 139, buyers: 102, sellers: 88 },
        h6: { buys: 1182, sells: 934, buyers: 462, sellers: 417 },
        h24: { buys: 3418, sells: 2910, buyers: 1253, sellers: 876 }
      },
      createdAt: "2026-11-28T12:00:00Z",
      history: sharedHistory,
      holders: [18.4, 9.8, 7.1, 4.6, 3.8]
    },
    {
      id: "demo-pool-b",
      tokenName: "Jupiter",
      symbol: "JUP",
      imageUrl: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png?1704266489",
      tokenAddress: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
      tokenSide: "base",
      poolAddress: "Sample pool address",
      poolName: "JUP / USDC",
      dexName: "Orca",
      price: 1.24,
      priceChange: { h1: -0.4, h6: 1.7, h24: 2.3 },
      volume: { h1: 68000, h6: 304000, h24: 1190000 },
      reserve: 1200000,
      transactions: {
        h1: { buys: 92, sells: 81, buyers: 57, sellers: 48 },
        h6: { buys: 510, sells: 464, buyers: 288, sellers: 241 },
        h24: { buys: 1780, sells: 1662, buyers: 910, sellers: 796 }
      },
      createdAt: "2026-10-19T08:30:00Z",
      history: sharedHistory.map((row, index) => ({ ...row, close: row.close * 12 + Math.sin(index) * .12, volume: row.volume * 1.4 })),
      holders: [11.2, 8.5, 5.9, 5.2, 3.1]
    },
    {
      id: "demo-pool-c",
      tokenName: "Raydium",
      symbol: "RAY",
      imageUrl: "https://coin-images.coingecko.com/coins/images/13928/large/PSigc4ie_400x400.jpg?1696513668",
      tokenAddress: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
      tokenSide: "base",
      poolAddress: "Sample pool address",
      poolName: "RAY / SOL",
      dexName: "Meteora",
      price: 0.0186,
      priceChange: { h1: 0.2, h6: -2.6, h24: -3.1 },
      volume: { h1: 19000, h6: 183000, h24: 498000 },
      reserve: 286000,
      transactions: {
        h1: { buys: 34, sells: 41, buyers: 26, sellers: 29 },
        h6: { buys: 258, sells: 302, buyers: 139, sellers: 155 },
        h24: { buys: 802, sells: 936, buyers: 421, sellers: 462 }
      },
      createdAt: "2026-11-30T16:10:00Z",
      history: sharedHistory.map((row, index) => ({ ...row, close: row.close * .21 - index * .00013, volume: row.volume * .38 })),
      holders: [27.8, 8.2, 6.1, 4.1, 2.7]
    }
  ];
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function readStoredList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function saveStoredList(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    showMessage("This browser is not saving local preferences.", "error");
  }
}

function numeric(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function compactUsd(value) {
  const amount = numeric(value);
  if (amount === null) return "Not available";
  if (Math.abs(amount) >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}m`;
  if (Math.abs(amount) >= 10_000) return `$${(amount / 1_000).toFixed(0)}k`;
  if (Math.abs(amount) >= 1_000) return `$${(amount / 1_000).toFixed(1)}k`;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(amount);
}

function preciseUsd(value) {
  const amount = numeric(value);
  if (amount === null) return "Not available";
  const digits = amount < 0.01 ? 6 : amount < 1 ? 4 : 2;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: digits }).format(amount);
}

function tableUsd(value, compact = false) {
  const amount = numeric(value);
  if (amount === null) return '<span class="value-main unavailable" title="Not returned by this data source">—</span>';
  const formatted = compact ? compactUsd(amount) : preciseUsd(amount);
  return `<span class="value-main" title="${preciseUsd(amount)}">${formatted}</span>`;
}

function formatCount(value) {
  const amount = numeric(value);
  return amount === null ? "Not available" : new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
}

function formatPct(value) {
  const amount = numeric(value);
  if (amount === null) return "Not available";
  return `${amount > 0 ? "+" : ""}${amount.toFixed(2)}%`;
}

function shortenAddress(address) {
  const value = String(address ?? "");
  if (!value || value.toLowerCase().includes("sample")) return value || "Address not available";
  if (value.length <= 17) return value;
  return `${value.slice(0, 6)}…${value.slice(-5)}`;
}

function safeTokenImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function tokenLogoMarkup(pool, classes = "") {
  const monogram = String(pool.symbol || pool.tokenName || "??").slice(0, 2).toUpperCase();
  const imageUrl = safeTokenImageUrl(pool.imageUrl);
  return `<span class="pool-monogram ${classes}" aria-hidden="true">
    <span class="pool-monogram-fallback">${escapeHtml(monogram)}</span>
    ${imageUrl ? `<img class="pool-logo-image" data-token-logo src="${escapeHtml(imageUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}
  </span>`;
}

function bindTokenLogoFallback(container) {
  container.querySelectorAll("[data-token-logo]").forEach((image) => {
    image.addEventListener("error", () => image.remove(), { once: true });
  });
}

function timeLabel() {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
}

function showMessage(message, kind = "") {
  elements.formMessage.textContent = message;
  elements.formMessage.className = `form-message ${kind}`.trim();
}

function setDataState(label, state) {
  elements.dataState.className = `data-state ${state === "live" ? "live-state" : "demo-state"}`;
  elements.dataState.innerHTML = `<span class="state-mark" aria-hidden="true"></span><span>${escapeHtml(label)}</span>`;
  elements.demoBanner.hidden = state === "live";
}

function parsePoolResults(payload, query) {
  const included = new Map((payload.included || []).map((item) => [item.id, item]));
  const needle = query.trim().toLowerCase();

  return (payload.data || []).map((pool) => {
    const attributes = pool.attributes || {};
    const baseId = pool.relationships?.base_token?.data?.id;
    const quoteId = pool.relationships?.quote_token?.data?.id;
    const base = included.get(baseId)?.attributes || {};
    const quote = included.get(quoteId)?.attributes || {};
    const dexId = pool.relationships?.dex?.data?.id;
    const dex = included.get(dexId)?.attributes?.name || dexId || "DEX";
    const tokens = [
      { ...base, id: baseId, side: "base" },
      { ...quote, id: quoteId, side: "quote" }
    ];
    const score = (token) => {
      const fields = [token.address, token.name, token.symbol].map((field) => String(field || "").toLowerCase());
      return fields.some((field) => field === needle) ? 3 : fields.some((field) => field.includes(needle)) ? 1 : 0;
    };
    const chosen = tokens.sort((left, right) => score(right) - score(left))[0];
    const tokenAddress = chosen.address || chosen.id?.split("_").slice(1).join("_") || "";

    return {
      id: pool.id,
      tokenName: chosen.name || "Unknown token",
      symbol: chosen.symbol || "—",
      imageUrl: chosen.image_url || chosen.imageUrl || "",
      tokenAddress,
      tokenSide: chosen.side,
      poolAddress: attributes.address || "",
      poolName: attributes.name || "Pool name unavailable",
      dexName: dex,
      price: chosen.side === "quote" ? attributes.quote_token_price_usd : attributes.base_token_price_usd,
      priceChange: attributes.price_change_percentage || {},
      volume: attributes.volume_usd || {},
      reserve: attributes.reserve_in_usd,
      transactions: attributes.transactions || {},
      createdAt: attributes.pool_created_at,
      marketCap: attributes.market_cap_usd,
      fdv: attributes.fdv_usd,
      history: [],
      holders: []
    };
  });
}

async function apiRequest(route, payload) {
  const response = await fetch(`${API_BASE_URL}${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || `The request failed with status ${response.status}.`);
  }
  return result;
}

async function fetchTokenLogo(tokenAddress) {
  if (tokenLogoCache.has(tokenAddress)) return tokenLogoCache.get(tokenAddress);
  if (tokenLogoRequests.has(tokenAddress)) return tokenLogoRequests.get(tokenAddress);

  const request = apiRequest("/api/token-logo", { tokenAddress })
    .then((payload) => {
      const imageUrl = safeTokenImageUrl(payload.data?.attributes?.image_url);
      tokenLogoCache.set(tokenAddress, imageUrl);
      return imageUrl;
    })
    .catch(() => "")
    .finally(() => tokenLogoRequests.delete(tokenAddress));

  tokenLogoRequests.set(tokenAddress, request);
  return request;
}

async function hydrateTokenLogos(poolResults) {
  const addresses = new Set(poolResults
    .filter((pool) => !safeTokenImageUrl(pool.imageUrl) && pool.tokenAddress)
    .map((pool) => pool.tokenAddress));

  await Promise.all([...addresses].map(async (tokenAddress) => {
    const imageUrl = await fetchTokenLogo(tokenAddress);
    if (!imageUrl) return;
    poolResults.forEach((pool) => {
      if (pool.tokenAddress === tokenAddress && !safeTokenImageUrl(pool.imageUrl)) {
        pool.imageUrl = imageUrl;
      }
    });
  }));

  if (pools === poolResults) renderAll();
}

function currentPool() {
  return pools[selectedIndex] || null;
}

function currentChange(pool) {
  return pool?.priceChange?.[activePeriod];
}

function currentVolume(pool) {
  return pool?.volume?.[activePeriod];
}

function currentTransactions(pool) {
  return pool?.transactions?.[activePeriod] || {};
}

function periodLabel(period = activePeriod) {
  const hours = Number(String(period).replace("h", ""));
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

function poolKey(pool) {
  const address = String(pool?.tokenAddress || "");
  return address && !address.toLowerCase().includes("sample") ? address.toLowerCase() : String(pool?.id || "");
}

function isWatched(pool) {
  return watchlist.includes(poolKey(pool));
}

function updateWatchlistBadge() {
  elements.watchlistCount.textContent = String(watchlist.length);
  elements.watchlistCount.setAttribute("aria-label", `${watchlist.length} saved tokens`);
}

function toggleWatchlist(key) {
  if (!key) return;
  watchlist = watchlist.includes(key) ? watchlist.filter((item) => item !== key) : [...watchlist, key];
  saveStoredList(WATCHLIST_STORAGE_KEY, watchlist);
  renderAll();
}

function getChange7d(pool) {
  const provided = numeric(pool?.priceChange?.d7 ?? pool?.priceChange?.d7_percentage);
  if (provided !== null) return provided;
  const rows = (pool?.history || []).filter((row) => Number.isFinite(numeric(row.close)));
  if (rows.length < 2) return null;
  const latest = rows[rows.length - 1];
  const cutoff = numeric(latest.timestamp) - 7 * 86400;
  const earlier = rows.find((row) => numeric(row.timestamp) >= cutoff) || rows[0];
  const start = numeric(earlier.close);
  const end = numeric(latest.close);
  return start && end !== null ? ((end / start) - 1) * 100 : null;
}

function normalizedDex(pool) {
  return String(pool?.dexName || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isNewPool(pool) {
  const created = Date.parse(pool?.createdAt || "");
  return Number.isFinite(created) && Date.now() - created <= 30 * 86400000;
}

function getFilteredPools() {
  let visible = pools.map((pool, index) => ({ pool, index }));
  if (activePoolFilter === "gainers") visible = visible.filter(({ pool }) => numeric(pool.priceChange?.h24) > 0);
  if (activePoolFilter === "losers") visible = visible.filter(({ pool }) => numeric(pool.priceChange?.h24) < 0);
  if (activePoolFilter === "new") visible = visible.filter(({ pool }) => isNewPool(pool));
  if (activePoolFilter === "watchlist") visible = visible.filter(({ pool }) => isWatched(pool));
  const selectedDex = elements.dexFilter.value;
  if (selectedDex !== "all") visible = visible.filter(({ pool }) => normalizedDex(pool) === selectedDex.replace(/[^a-z0-9]/g, ""));

  const valueFor = (pool) => ({
    rank: pools.indexOf(pool), name: String(pool.tokenName || pool.symbol || "").toLowerCase(),
    price: numeric(pool.price), h1: numeric(pool.priceChange?.h1), h24: numeric(pool.priceChange?.h24),
    d7: getChange7d(pool), volume: numeric(pool.volume?.h24), reserve: numeric(pool.reserve),
    new: Date.parse(pool.createdAt || "") || null
  })[sortKey];

  visible.sort((left, right) => {
    const a = valueFor(left.pool);
    const b = valueFor(right.pool);
    if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
    if (b === null || b === undefined) return -1;
    const comparison = typeof a === "string" ? a.localeCompare(b) : a - b;
    return comparison * (sortDirection === "ascending" ? 1 : -1);
  });
  return visible;
}

function sparklineMarkup(pool) {
  const values = (pool.history || []).slice(-7).map((row) => numeric(row.close)).filter((value) => value !== null);
  if (values.length < 2) return '<span class="sparkline-empty" title="Trend loads when this pool is opened">—</span>';
  const low = Math.min(...values);
  const high = Math.max(...values);
  const spread = high - low || Math.abs(high) * .01 || 1;
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 76 + 2},${24 - ((value - low) / spread) * 20}`).join(" ");
  const trendClass = values.at(-1) >= values[0] ? "" : "negative";
  return `<svg class="sparkline ${trendClass}" viewBox="0 0 80 28" role="img" aria-label="7 day price trend"><polyline points="${points}" fill="none" vector-effect="non-scaling-stroke"></polyline></svg>`;
}

function changeCell(value, compact = false) {
  const amount = numeric(value);
  if (amount === null) return '<span class="value-main unavailable" title="Not returned by this data source">—</span>';
  const trend = amount >= 0 ? "positive" : "negative";
  const arrow = compact ? (amount >= 0 ? "↑ " : "↓ ") : "";
  return `<span class="value-main ${trend}">${arrow}${formatPct(amount)}</span>`;
}

function renderMarketRow(pool, rank, compact = false) {
  const poolIndex = pools.indexOf(pool);
  const key = poolKey(pool);
  const starred = isWatched(pool);
  const tx = pool.transactions?.h24 || {};
  const selected = poolIndex === selectedIndex ? "selected-row" : "";
  const buyerCount = numeric(tx.buyers) === null ? "—" : formatCount(tx.buyers);
  const sellerCount = numeric(tx.sellers) === null ? "—" : formatCount(tx.sellers);
  const star = `<button class="star-button" type="button" data-watch-key="${escapeHtml(key)}" aria-pressed="${starred}" aria-label="${starred ? "Remove" : "Add"} ${escapeHtml(pool.tokenName)} ${starred ? "from" : "to"} watchlist" title="${starred ? "Remove from" : "Add to"} watchlist"><svg viewBox="0 0 20 20" fill="${starred ? "currentColor" : "none"}" aria-hidden="true"><path d="m10 2.8 2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L10 2.8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></button>`;
  const token = `<button class="pool-select" type="button" data-pool-index="${poolIndex}" aria-label="Open ${escapeHtml(pool.tokenName)} pool details">
    ${tokenLogoMarkup(pool, `tone-${rank % 4}`)}
    <span class="pool-copy"><span class="pool-title">${escapeHtml(pool.tokenName)} <span class="pool-symbol">${escapeHtml(pool.symbol)}</span></span><span class="pool-detail">${escapeHtml(pool.poolName)} <span class="pool-separator">·</span> ${escapeHtml(pool.dexName)}</span></span>
  </button>`;
  if (compact) return `<tr class="${selected}"><td><div class="mobile-token-cell">${star}${token}</div></td><td>${tableUsd(pool.price)}</td><td>${changeCell(pool.priceChange?.h24, true)}</td><td>${sparklineMarkup(pool)}</td></tr>`;
  return `<tr class="${selected}">
    <td>${star}</td>
    <td class="rank-cell">${rank}</td><td>${token}</td><td>${tableUsd(pool.price)}</td>
    <td>${changeCell(pool.priceChange?.h1)}</td><td>${changeCell(pool.priceChange?.h24)}</td><td>${changeCell(getChange7d(pool))}</td>
    <td>${tableUsd(pool.volume?.h24, true)}</td><td>${tableUsd(pool.reserve, true)}</td>
    <td><span class="value-main" title="Buyers / sellers in last 24 hours">${buyerCount} / ${sellerCount}</span></td><td>${sparklineMarkup(pool)}</td>
  </tr>`;
}

function highlightPools(kind, visible) {
  const results = visible.map(({ pool }) => pool);
  if (kind === "gainers") return results.filter((pool) => numeric(pool.priceChange?.h24) > 0).sort((a, b) => numeric(b.priceChange?.h24) - numeric(a.priceChange?.h24)).slice(0, 3);
  if (kind === "volume") return [...results].sort((a, b) => (numeric(b.volume?.h24) ?? -Infinity) - (numeric(a.volume?.h24) ?? -Infinity)).slice(0, 3);
  if (kind === "new") return results.filter(isNewPool).sort((a, b) => Date.parse(b.createdAt || "") - Date.parse(a.createdAt || "")).slice(0, 3);
  return [...results].sort((a, b) => {
    const trades = (pool) => (numeric(pool.transactions?.h24?.buys) || 0) + (numeric(pool.transactions?.h24?.sells) || 0);
    return trades(b) - trades(a) || (numeric(b.volume?.h24) ?? 0) - (numeric(a.volume?.h24) ?? 0);
  }).slice(0, 3);
}

function renderHighlights(visible) {
  elements.highlightContext.textContent = isDemo ? "Sample data" : `${pools.length} search results`;
  elements.highlightLists.forEach((list) => {
    const kind = list.dataset.highlightList;
    const items = highlightPools(kind, visible);
    if (!items.length) {
      list.innerHTML = `<span class="highlight-empty">${pools.length ? "No matching data in this view" : "Search for a token to see results"}</span>`;
      return;
    }
    list.innerHTML = items.map((pool) => {
      const index = pools.indexOf(pool);
      const value = kind === "gainers" ? formatPct(pool.priceChange?.h24) : kind === "volume" ? (numeric(pool.volume?.h24) === null ? "—" : compactUsd(pool.volume?.h24)) : kind === "new" ? `${Math.max(0, Math.floor((Date.now() - Date.parse(pool.createdAt)) / 86400000))}d ago` : (numeric(pool.volume?.h24) === null ? "—" : compactUsd(pool.volume?.h24));
      const color = kind === "gainers" ? "positive" : "";
      return `<button class="highlight-row" type="button" data-pool-index="${index}" title="Open ${escapeHtml(pool.tokenName)} pool"><span class="highlight-logo">${tokenLogoMarkup(pool)}</span><span class="highlight-name">${escapeHtml(pool.tokenName)} <span class="highlight-symbol">${escapeHtml(pool.symbol)}</span></span><span class="highlight-value ${color}">${escapeHtml(value)}</span></button>`;
    }).join("");
    bindTokenLogoFallback(list);
  });
}

function renderMarketSummary(visible) {
  const volumes = pools.map((pool) => numeric(pool.volume?.h24)).filter((value) => value !== null);
  const totalVolume = volumes.length ? volumes.reduce((sum, value) => sum + value, 0) : null;
  elements.marketPools.textContent = String(visible.length);
  elements.marketVolume.textContent = totalVolume === null ? "—" : compactUsd(totalVolume);
  elements.marketVolume.title = totalVolume === null ? "No provider volume returned" : preciseUsd(totalVolume);
  elements.marketUpdated.textContent = isDemo ? "Sample data" : currentUpdatedAt;
  elements.updatedAt.textContent = isDemo ? "Sample figures · no live data" : `Updated ${currentUpdatedAt}`;
}

function renderRecentTokens() {
  elements.recentTokens.innerHTML = recentTokens.slice(0, 6).map((token) => `<button class="recent-token" type="button" data-recent-address="${escapeHtml(token.address)}" data-recent-query="${escapeHtml(token.symbol || token.name)}" data-recent-pool="${escapeHtml(token.pool || "")}">${tokenLogoMarkup(token)}<span>${escapeHtml(token.name)}</span><strong>${escapeHtml(token.symbol)}</strong></button>`).join("");
  elements.recentSection.hidden = recentTokens.length === 0;
  bindTokenLogoFallback(elements.recentTokens);
}

function recordRecent(pool) {
  if (isDemo || !pool.tokenAddress) return;
  const key = poolKey(pool);
  recentTokens = [{ key, address: pool.tokenAddress, name: pool.tokenName, symbol: pool.symbol, imageUrl: safeTokenImageUrl(pool.imageUrl), pool: pool.poolAddress }, ...recentTokens.filter((token) => token.key !== key)].slice(0, 8);
  saveStoredList(RECENT_STORAGE_KEY, recentTokens);
}

function renderLoadingRows() {
  const row = '<tr class="skeleton-row"><td colspan="11"><span></span></td></tr>';
  elements.resultsBody.innerHTML = row.repeat(5);
  elements.mobileResultsBody.innerHTML = '<tr class="skeleton-row"><td colspan="4"><span></span></td></tr>'.repeat(4);
}

function renderTable() {
  const visible = getFilteredPools();
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  currentPage = Math.min(currentPage, pages);
  const start = (currentPage - 1) * pageSize;
  const page = visible.slice(start, start + pageSize);
  const emptyMessage = pools.length
    ? "No pools match these filters. Try another DEX, filter or watchlist selection."
    : "No Solana DEX pools matched this search. Check the spelling or try a mint address.";

  elements.resultsBody.innerHTML = page.length
    ? page.map(({ pool }, index) => renderMarketRow(pool, start + index + 1)).join("")
    : `<tr class="empty-row"><td colspan="11">${emptyMessage}</td></tr>`;
  elements.mobileResultsBody.innerHTML = page.length
    ? page.map(({ pool }, index) => renderMarketRow(pool, start + index + 1, true)).join("")
    : `<tr class="empty-row"><td colspan="4">${emptyMessage}</td></tr>`;
  bindTokenLogoFallback(elements.resultsBody);
  bindTokenLogoFallback(elements.mobileResultsBody);

  const count = visible.length;
  elements.paginationCaption.textContent = count ? `Showing ${start + 1}–${Math.min(start + pageSize, count)} of ${count} pools` : "Showing 0 pools";
  elements.pageNumber.textContent = `${currentPage} / ${pages}`;
  elements.pagePrev.disabled = currentPage <= 1;
  elements.pageNext.disabled = currentPage >= pages;
  elements.resultsCaption.textContent = count ? (isDemo ? "Illustrative example pools · fictional values" : `${count} pool${count === 1 ? "" : "s"} in this view · reported by CoinGecko`) : emptyMessage;
  elements.paginationCaption.title = count === pools.length ? "Search-result pool count" : `${count} visible from ${pools.length} search-result pools`;
  elements.highlightLists.forEach((list) => bindTokenLogoFallback(list));
  document.querySelectorAll("[data-sort-key]").forEach((button) => {
    button.closest("th")?.setAttribute("aria-sort", button.dataset.sortKey === sortKey ? sortDirection : "none");
  });
  document.querySelectorAll("[data-pool-filter]").forEach((button) => {
    const active = button.dataset.poolFilter === activePoolFilter;
    button.classList.toggle("active", active && button.classList.contains("filter-tab"));
    if (button.classList.contains("filter-tab")) button.setAttribute("aria-pressed", String(active));
  });
  renderHighlights(visible);
  renderMarketSummary(visible);
}

function renderMeasures(pool) {
  const transactions = currentTransactions(pool);
  const change = numeric(currentChange(pool));
  const volume = numeric(currentVolume(pool));
  const reserve = numeric(pool.reserve);
  const ratio = volume !== null && reserve > 0 ? volume / reserve : null;
  const changeClass = change === null ? "" : change >= 0 ? "positive" : "negative";

  elements.measureStrip.innerHTML = `
    <div class="measure"><span class="measure-label">Price in USD</span><strong class="measure-value">${preciseUsd(pool.price)}</strong><span class="measure-caption">selected pool token</span></div>
    <div class="measure"><span class="measure-label">Price change</span><strong class="measure-value ${changeClass}">${formatPct(change)}</strong><span class="measure-caption">last ${periodLabel()}</span></div>
    <div class="measure"><span class="measure-label">Reported volume</span><strong class="measure-value">${compactUsd(volume)}</strong><span class="measure-caption">selected period</span></div>
    <div class="measure"><span class="measure-label">Volume / reserve</span><strong class="measure-value">${ratio === null ? "Not available" : `${ratio.toFixed(2)}×`}</strong><span class="measure-caption">context ratio</span></div>`;

  const buyers = numeric(transactions.buyers);
  const sellers = numeric(transactions.sellers);
  const changeText = change === null ? "Price change is not available for this period." : `Price moved ${formatPct(change)} over the last ${periodLabel()} in this pool.`;
  const participationText = buyers === null || sellers === null
    ? "The provider did not return buyer and seller counts for this period."
    : `The provider reports ${formatCount(buyers)} buyers and ${formatCount(sellers)} sellers for this pool. These are provider counts, not verified people.`;
  const activityAvailable = buyers !== null && sellers !== null;

  elements.observations.innerHTML = `
    <div class="observation"><div class="observation-heading"><strong>${change !== null && change > 0 ? "Price moved up" : change !== null && change < 0 ? "Price moved down" : "Price change"}</strong><span class="insight-tag ${change === null ? "watch" : "info"}">${change === null ? "Watch" : "Info"}</span></div><p>${escapeHtml(changeText)}</p></div>
    <div class="observation"><div class="observation-heading"><strong>Pool activity</strong><span class="insight-tag ${activityAvailable ? "info" : "watch"}">${activityAvailable ? "Info" : "Watch"}</span></div><p>${escapeHtml(participationText)}</p></div>`;

  if (ratio === null) {
    elements.ratioNote.innerHTML = '<span class="insight-tag watch">Watch</span><p>The volume to reserve comparison is unavailable for this pool.</p>';
  } else {
    elements.ratioNote.innerHTML = `<span class="insight-tag caution">Caution</span><p>Reported volume is ${ratio.toFixed(2)} times the pool's current reserve over this period. This compares a time-based flow with a current snapshot. It does not prove unique demand or a repeatable exit price.</p>`;
  }
}

function renderHolders() {
  if (!holderRows.length) {
    elements.holdersContent.innerHTML = '<div class="holder-empty">Top address data is unavailable for this sample or key. The holder endpoint can also return limited data for some tokens.</div>';
    return;
  }

  const top = holderRows.slice(0, 10);
  const share = top.reduce((sum, holder) => sum + (numeric(holder.percentage) || 0), 0);
  elements.holdersContent.innerHTML = `
    <div class="holder-summary"><strong>${share.toFixed(1)}%</strong><span>combined share of top ${top.length} addresses</span></div>
    <div class="holder-bar" role="img" aria-label="Top ${top.length} addresses hold ${share.toFixed(1)} percent combined">
      ${top.map((holder) => `<span class="holder-segment" style="width:${Math.max(0, Math.min(100, numeric(holder.percentage) || 0))}%"></span>`).join("")}
    </div>
    <div class="holder-list">${top.map((holder, index) => `<div class="holder-row"><span class="holder-address">${escapeHtml(holder.label || `Address ${index + 1}`)} · ${escapeHtml(shortenAddress(holder.address))}</span><span class="holder-percent">${(numeric(holder.percentage) || 0).toFixed(2)}%</span></div>`).join("")}</div>`;
}

function drawChart(rows) {
  if (!rows.length) {
    elements.chartFrame.innerHTML = '<div class="chart-empty">Historical candles are not available for this pool. Current market data can still be reviewed above.</div>';
    return;
  }

  const visible = rows.slice(-chartDays);
  const hasOhlc = visible.length > 0 && visible.every((row) => [row.open, row.high, row.low, row.close].every(Number.isFinite));
  const width = 680;
  const height = 218;
  const left = 45;
  const right = 12;
  const top = 12;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const priceAreaHeight = plotHeight * .72;
  const prices = visible.flatMap((row) => hasOhlc ? [row.low, row.high] : [row.close]).filter(Number.isFinite);
  const volumes = visible.map((row) => row.volume).filter(Number.isFinite);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const priceSpan = Math.max(maxPrice - minPrice, Math.abs(maxPrice) * .04, 0.0000001);
  const maxVolume = Math.max(...volumes, 1);
  const step = plotWidth / Math.max(visible.length, 1);
  const yForPrice = (price) => top + (maxPrice - price) / priceSpan * priceAreaHeight;
  const points = visible.map((row, index) => {
    const x = left + step * index + step / 2;
    const y = yForPrice(row.close);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const bars = visible.map((row, index) => {
    const x = left + step * index + step * .18;
    const barWidth = Math.max(2, step * .64);
    const volume = numeric(row.volume) || 0;
    const barHeight = (volume / maxVolume) * plotHeight * .22;
    return `<rect x="${x.toFixed(1)}" y="${(top + plotHeight - barHeight).toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="2" fill="#dcebe4"/>`;
  }).join("");
  const candles = visible.map((row, index) => {
    const x = left + step * index + step / 2;
    const color = row.close >= row.open ? "#2d806f" : "#d99555";
    const bodyTop = Math.min(yForPrice(row.open), yForPrice(row.close));
    const bodyHeight = Math.max(1.5, Math.abs(yForPrice(row.open) - yForPrice(row.close)));
    const candleWidth = Math.max(3, Math.min(11, step * .58));
    return `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${yForPrice(row.high).toFixed(1)}" y2="${yForPrice(row.low).toFixed(1)}" stroke="${color}" stroke-width="1.2"/><rect x="${(x - candleWidth / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${candleWidth.toFixed(1)}" height="${bodyHeight.toFixed(1)}" rx="1" fill="${color}"/>`;
  }).join("");
  const grid = [0, 1, 2, 3].map((index) => {
    const y = top + (priceAreaHeight / 3) * index;
    const label = maxPrice - (priceSpan / 3) * index;
    return `<line x1="${left}" x2="${width - right}" y1="${y}" y2="${y}" stroke="#e9efec" stroke-width="1"/><text x="0" y="${y + 3}" fill="#819088" font-size="9" font-family="IBM Plex Mono, Consolas, monospace">${escapeHtml(preciseUsd(label))}</text>`;
  }).join("");
  const firstDate = new Date(visible[0].timestamp * 1000);
  const middleDate = new Date(visible[Math.floor((visible.length - 1) / 2)].timestamp * 1000);
  const lastDate = new Date(visible[visible.length - 1].timestamp * 1000);
  const labels = [
    { x: left, date: firstDate, anchor: "start" },
    { x: width / 2, date: middleDate, anchor: "middle" },
    { x: width - right, date: lastDate, anchor: "end" }
  ].map(({ x, date, anchor }) => `<text x="${x}" y="${height - 5}" text-anchor="${anchor}" fill="#819088" font-size="9" font-family="Manrope, Segoe UI, sans-serif">${date.toLocaleDateString("en", { month: "short", day: "numeric" })}</text>`).join("");

  const priceMarks = hasOhlc
    ? candles
    : `<polyline points="${points}" fill="none" stroke="#2d806f" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const chartType = hasOhlc ? "Daily OHLC candles" : "Daily close prices";
  elements.chartFrame.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${chartType} and volume for ${escapeHtml(currentPool()?.tokenName || "the selected token")}">
    ${grid}${bars}${priceMarks}${labels}
  </svg>`;
}

function renderMetricBar(label, value, kind, maximum) {
  const amount = numeric(value);
  const width = amount === null ? 0 : Math.max(0, Math.min(100, (amount / maximum) * 100));
  return '<div class="metric-bar-row">' +
    '<div class="metric-bar-heading"><span>' + escapeHtml(label) + '</span><strong>' + formatCount(amount) + '</strong></div>' +
    '<div class="metric-bar-track" role="img" aria-label="' + escapeHtml(label + ': ' + formatCount(amount)) + '">' +
      '<span class="metric-bar-fill ' + kind + '" style="width:' + width + '%"></span>' +
    '</div></div>';
}

function drawFlowChart(pool) {
  const transactions = currentTransactions(pool);
  const buys = numeric(transactions.buys);
  const sells = numeric(transactions.sells);
  if (buys === null && sells === null) {
    elements.chartFrame.innerHTML = '<div class="chart-empty">Transaction flow is not available for this pool and period.</div>';
    return;
  }

  const buyCount = buys || 0;
  const sellCount = sells || 0;
  const total = buyCount + sellCount;
  const maximum = Math.max(buyCount, sellCount, 1);
  const buyShare = total ? (buyCount / total) * 100 : null;
  elements.chartFrame.innerHTML = '<div class="analytics-viz flow-viz">' +
    '<div class="viz-kpi"><span class="viz-label">Buy share of reported swaps</span>' +
    '<strong>' + (buyShare === null ? 'Not available' : buyShare.toFixed(1) + '%') + '</strong>' +
    '<span class="viz-caption">Buys ÷ (buys + sells) for the selected period</span></div>' +
    '<div class="metric-bars">' +
      renderMetricBar('Buy transactions', buys, 'buy', maximum) +
      renderMetricBar('Sell transactions', sells, 'sell', maximum) +
    '</div><div class="flow-participants">' +
      '<div><span>Buyer addresses</span><strong>' + formatCount(transactions.buyers) + '</strong></div>' +
      '<div><span>Seller addresses</span><strong>' + formatCount(transactions.sellers) + '</strong></div>' +
    '</div></div>';
}

function drawLiquidityChart(pool) {
  const volume = numeric(currentVolume(pool));
  const reserve = numeric(pool.reserve);
  if (volume === null && reserve === null) {
    elements.chartFrame.innerHTML = '<div class="chart-empty">Volume and reserve data are not available for this pool.</div>';
    return;
  }

  const maximum = Math.max(volume || 0, reserve || 0, 1);
  const ratio = volume !== null && reserve > 0 ? volume / reserve : null;
  elements.chartFrame.innerHTML = '<div class="analytics-viz liquidity-viz">' +
    '<div class="viz-kpi"><span class="viz-label">Volume / current reserve</span>' +
    '<strong>' + (ratio === null ? 'Not available' : ratio.toFixed(2) + '×') + '</strong>' +
    '<span class="viz-caption">Context ratio for the selected period</span></div>' +
    '<div class="metric-bars">' +
      renderMetricBar('Reported volume · period total', volume, 'volume', maximum) +
      renderMetricBar('Pool reserve · current snapshot', reserve, 'reserve', maximum) +
    '</div><p class="viz-caveat">Volume is a time-based flow; reserve is a current snapshot. This ratio does not guarantee an exit price.</p>' +
    '</div>';
}

function drawHolderChart() {
  if (!holderRows.length) {
    elements.chartFrame.innerHTML = '<div class="chart-empty">Holder data is not available for this token or API plan.</div>';
    return;
  }

  const top = holderRows.slice(0, 5);
  const share = top.reduce((sum, holder) => sum + (numeric(holder.percentage) || 0), 0);
  const rows = top.map((holder, index) => {
    const percent = Math.max(0, Math.min(100, numeric(holder.percentage) || 0));
    const label = holder.label || 'Address ' + (index + 1);
    const address = shortenAddress(holder.address);
    return '<div class="holder-view-row"><div class="holder-view-heading">' +
      '<span><i class="holder-key key-' + (index + 1) + '"></i>' + escapeHtml(label) + ' · ' + escapeHtml(address) + '</span>' +
      '<strong>' + percent.toFixed(2) + '%</strong></div>' +
      '<div class="metric-bar-track" role="img" aria-label="' + escapeHtml(label + ' holds ' + percent.toFixed(2) + ' percent') + '">' +
      '<span class="metric-bar-fill holder-fill key-' + (index + 1) + '" style="width:' + percent + '%"></span></div></div>';
  }).join('');

  elements.chartFrame.innerHTML = '<div class="analytics-viz holders-viz">' +
    '<div class="viz-kpi"><span class="viz-label">Combined top-five share</span><strong>' + share.toFixed(1) + '%</strong>' +
    '<span class="viz-caption">Provider snapshot across ' + top.length + ' addresses</span></div>' +
    '<div class="holder-view-list">' + rows + '</div></div>';
}

function setChartLegend(items) {
  elements.chartLegend.innerHTML = items.map((item) =>
    '<span><i class="legend-' + item[0] + '"></i>' + escapeHtml(item[1]) + '</span>'
  ).join('');
}

function renderAnalytics(pool) {
  document.querySelectorAll('[data-analytics-view]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.analyticsView === analyticsView));
  });
  elements.chartControls.hidden = analyticsView !== 'price';

  if (analyticsView === 'flow') {
    elements.chartTitle.textContent = 'DEX trading flow';
    elements.chartCaption.textContent = 'CoinGecko-reported swaps · ' + activePeriod.replace('h', '') + ' hour window';
    setChartLegend([['buy', 'Buy transactions'], ['sell', 'Sell transactions']]);
    elements.chartFootnote.textContent = isDemo
      ? 'Illustrative sample. Buyer and seller counts are provider-style examples, not people.'
      : 'CoinGecko-reported swaps and address counts. Addresses are not confirmed people.';
    drawFlowChart(pool);
    return;
  }

  if (analyticsView === 'liquidity') {
    elements.chartTitle.textContent = 'Liquidity context';
    elements.chartCaption.textContent = 'Period DEX volume compared with the pool’s current reserve';
    setChartLegend([['volume', 'Period volume'], ['reserve', 'Current reserve']]);
    elements.chartFootnote.textContent = 'A flow-to-snapshot comparison, not a guaranteed exit price.';
    drawLiquidityChart(pool);
    return;
  }

  if (analyticsView === 'holders') {
    elements.chartTitle.textContent = 'Holder concentration';
    elements.chartCaption.textContent = 'Share of supply in the provider’s top-address snapshot';
    setChartLegend([['holder', 'Share by address']]);
    elements.chartFootnote.textContent = 'Addresses are not people; pool and program accounts may affect this view.';
    drawHolderChart();
    return;
  }

  elements.chartTitle.textContent = 'Price and volume';
  const visibleHistory = (pool.history || []).slice(-chartDays);
  const hasOhlc = visibleHistory.length > 0 && visibleHistory.every((row) => [row.open, row.high, row.low, row.close].every(Number.isFinite));
  elements.chartCaption.textContent = hasOhlc ? 'Daily OHLC candles and reported DEX volume' : 'Daily close and reported DEX volume';
  setChartLegend(hasOhlc ? [['candle', 'OHLC candle'], ['bar', 'Pool volume']] : [['line', 'Close price'], ['bar', 'Pool volume']]);
  elements.chartFootnote.textContent = isDemo
    ? 'Illustrative sample. No live data is connected.'
    : 'CoinGecko API · ' + chartDays + ' daily observations requested · ' + currentUpdatedAt;
  drawChart(pool.history || []);
}

function renderBrief() {
  const pool = currentPool();
  if (!pool) {
    elements.briefSubtitle.textContent = "Search for a Solana token to create an evidence brief.";
    elements.tokenHeading.innerHTML = "";
    elements.measureStrip.innerHTML = "";
    elements.chartFrame.innerHTML = '<div class="chart-empty">Search for a token or load the example to see a report.</div>';
    elements.chartTitle.textContent = "Analytics";
    elements.chartCaption.textContent = "Search for a token to explore its data.";
    elements.chartLegend.innerHTML = "";
    elements.chartControls.hidden = analyticsView !== "price";
    elements.chartFootnote.textContent = "";
    elements.observations.innerHTML = "";
    elements.ratioNote.textContent = "";
    renderHolders();
    return;
  }

  elements.briefSubtitle.textContent = `${pool.dexName} pool · observed at ${currentUpdatedAt}`;
  const tokenAddress = pool.tokenAddress || "Address not available";
  elements.tokenHeading.innerHTML = `
    <div class="token-ident">
      ${tokenLogoMarkup(pool, "token-logo-large")}
      <div class="token-copy">
        <div class="token-title-line"><strong>${escapeHtml(pool.tokenName)}</strong><span>${escapeHtml(pool.symbol)}</span></div>
        <span class="token-address">${escapeHtml(tokenAddress)}</span>
      </div>
    </div>
    <span class="pool-badge">${escapeHtml(pool.poolName)}</span>`;
  bindTokenLogoFallback(elements.tokenHeading);

  renderMeasures(pool);
  renderHolders();
  renderAnalytics(pool);
}

function renderAll() {
  renderTable();
  renderRecentTokens();
  updateWatchlistBadge();
  renderBrief();
}

function setPoolFilter(filter) {
  activePoolFilter = filter;
  currentPage = 1;
  renderAll();
}

function setSort(key) {
  if (sortKey === key) {
    sortDirection = sortDirection === "ascending" ? "descending" : "ascending";
  } else {
    sortKey = key;
    sortDirection = key === "name" || key === "rank" ? "ascending" : "descending";
  }
  currentPage = 1;
  renderTable();
}

function applyTheme(theme) {
  const nextTheme = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = nextTheme;
  elements.themeToggle.setAttribute("aria-label", `Switch to ${nextTheme === "dark" ? "light" : "dark"} mode`);
  elements.themeToggle.title = `Switch to ${nextTheme === "dark" ? "light" : "dark"} mode`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", nextTheme === "dark" ? "#0d1217" : "#ffffff");
  try { localStorage.setItem(THEME_STORAGE_KEY, nextTheme); } catch { /* Theme still works for this page view. */ }
}

function setPeriod(period) {
  activePeriod = period;
  document.querySelectorAll("[data-period]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.period === period));
  });
  renderAll();
}

function setChartDays(days) {
  chartDays = Number(days);
  document.querySelectorAll("[data-chart-range]").forEach((button) => {
    button.setAttribute("aria-pressed", String(Number(button.dataset.chartRange) === chartDays));
  });
  renderBrief();
}

function setAnalyticsView(view) {
  analyticsView = view;
  renderBrief();
}

async function selectPool(index) {
  selectedIndex = index;
  const pool = currentPool();
  if (!pool) return;
  recordRecent(pool);
  ohlcvRows = pool.history || [];
  holderRows = (pool.holders || []).map((percentage, holderIndex) => ({
    label: `Sample address ${holderIndex + 1}`,
    address: `Sample address ${holderIndex + 1}`,
    percentage
  }));
  pool.history = ohlcvRows;
  renderAll();

  if (isDemo || !pool.poolAddress || !pool.tokenAddress) return;

  elements.chartFootnote.textContent = "Loading historical candles from CoinGecko API.";
  elements.holdersContent.innerHTML = '<div class="holder-empty">Loading the provider holder snapshot.</div>';

  const historyPromise = apiRequest("/api/ohlcv", {
    poolAddress: pool.poolAddress,
    tokenAddress: pool.tokenAddress
  }).then((payload) => {
    const list = payload.data?.attributes?.ohlcv_list || [];
    pool.history = list.map((row) => ({
      timestamp: numeric(row[0]), open: numeric(row[1]), high: numeric(row[2]), low: numeric(row[3]), close: numeric(row[4]), volume: numeric(row[5])
    })).filter((row) => Number.isFinite(row.timestamp) && Number.isFinite(row.close)).sort((a, b) => a.timestamp - b.timestamp);
  }).catch(() => {
    pool.history = [];
  });

  const holdersPromise = apiRequest("/api/holders", { tokenAddress: pool.tokenAddress })
    .then((payload) => { holderRows = payload.data?.attributes?.holders || []; })
    .catch(() => { holderRows = []; });

  await Promise.all([historyPromise, holdersPromise]);
  currentUpdatedAt = timeLabel();
  renderAll();
}

async function searchLive(query) {
  activePoolFilter = "all";
  currentPage = 1;
  elements.dexFilter.value = "all";
  elements.searchButton.disabled = true;
  elements.searchButton.querySelector("span").textContent = "Searching";
  showMessage("Searching CoinGecko for Solana pools…");
  renderLoadingRows();

  try {
    const payload = await apiRequest("/api/search", { query });
    pools = parsePoolResults(payload, query);
    if (!pools.length) {
      isDemo = false;
      pendingPoolAddress = "";
      holderRows = [];
      ohlcvRows = [];
      selectedIndex = 0;
      currentUpdatedAt = timeLabel();
      elements.resultsCaption.textContent = "No DEX pools returned for this Solana search";
      setDataState("Live search · no results", "live");
      showMessage("No Solana pools matched this search. Try a different token name or mint address.");
      renderAll();
      return;
    }

    isDemo = false;
    const linkedIndex = pendingPoolAddress
      ? pools.findIndex((pool) => pool.poolAddress === pendingPoolAddress)
      : -1;
    selectedIndex = linkedIndex >= 0 ? linkedIndex : 0;
    pendingPoolAddress = "";
    holderRows = [];
    ohlcvRows = [];
    currentUpdatedAt = timeLabel();
    elements.resultsCaption.textContent = `${pools.length} Solana DEX pool${pools.length === 1 ? "" : "s"} returned by CoinGecko`;
    setDataState("Live CoinGecko data", "live");
    showMessage(`Found ${pools.length} pool${pools.length === 1 ? "" : "s"}. Select one to inspect its brief.`, "success");
    renderAll();
    void hydrateTokenLogos(pools);
    await selectPool(selectedIndex);
  } catch (error) {
    renderAll();
    showMessage(error.message || "CoinGecko could not complete this search. Try again.", "error");
  } finally {
    elements.searchButton.disabled = false;
    elements.searchButton.querySelector("span").textContent = "Search token";
  }
}

function loadExample() {
  pendingPoolAddress = "";
  pools = makeDemoPools();
  selectedIndex = 0;
  activePeriod = "h24";
  chartDays = 30;
  analyticsView = "price";
  isDemo = true;
  activePoolFilter = "all";
  currentPage = 1;
  sortKey = "rank";
  sortDirection = "ascending";
  elements.dexFilter.value = "all";
  holderRows = pools[0].holders.map((percentage, index) => ({ label: `Sample address ${index + 1}`, address: `Sample address ${index + 1}`, percentage }));
  ohlcvRows = pools[0].history;
  currentUpdatedAt = "Demo figures are illustrative";
  elements.tokenQuery.value = "";
  elements.resultsCaption.textContent = "Illustrative sample metrics · real token names and logos";
  document.querySelectorAll("[data-period]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.period === "h24")));
  document.querySelectorAll("[data-chart-range]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.chartRange === "30")));
  setDataState("Illustrative demo data", "demo");
  showMessage("Example loaded. Token names and logos are real; the market figures are illustrative.");
  renderAll();
}

function downloadCsv() {
  const pool = currentPool();
  if (!pool) {
    showMessage("Search for a token before downloading a brief.", "error");
    return;
  }
  const transactions = currentTransactions(pool);
  const rows = [
    ["field", "value", "definition"],
    ["data_mode", isDemo ? "illustrative demo" : "CoinGecko API", "Source mode for this brief"],
    ["network", "Solana", "Selected network"],
    ["token_name", pool.tokenName, "Token from selected pool"],
    ["token_symbol", pool.symbol, "Token symbol from selected pool"],
    ["token_address", pool.tokenAddress, "Token mint address"],
    ["pool_name", pool.poolName, "Selected liquidity pool"],
    ["dex", pool.dexName, "DEX identifier or name"],
    ["period", activePeriod, "Selected API observation window"],
    ["price_usd", pool.price, "Selected token price in USD"],
    ["price_change_pct", currentChange(pool), "Provider reported percentage change"],
    ["volume_usd", currentVolume(pool), "Provider reported volume for period"],
    ["reserve_usd", pool.reserve, "Provider reported current pool reserve"],
    ["buyers", transactions.buyers, "Provider buyer count for period; not confirmed people"],
    ["sellers", transactions.sellers, "Provider seller count for period; not confirmed people"],
    ["observed_at", isDemo ? "illustrative sample" : currentUpdatedAt, "App observation time"]
  ];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${String(pool.symbol || "token").toLowerCase()}-research-brief.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showMessage("Brief downloaded as CSV.", "success");
}

async function copyBriefLink() {
  const pool = currentPool();
  if (!pool) {
    showMessage("Search for a token before copying a brief link.", "error");
    return;
  }
  const url = new URL(window.location.href);
  if (isDemo) {
    url.hash = "demo";
  } else {
    url.hash = new URLSearchParams({
      token: pool.tokenAddress,
      pool: pool.poolAddress,
      period: activePeriod,
      view: analyticsView,
      days: String(chartDays)
    }).toString();
  }
  try {
    await navigator.clipboard.writeText(url.toString());
    showMessage("Research link copied with this pool, time window, and analytics view.", "success");
  } catch {
    showMessage("Clipboard access is unavailable. Copy the page address from your browser.", "error");
  }
}

elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = elements.tokenQuery.value.trim();
  if (!query) {
    showMessage("Enter a token name, symbol, or mint address.", "error");
    elements.tokenQuery.focus();
    return;
  }
  searchLive(query);
});
elements.sampleButton.addEventListener("click", loadExample);
elements.downloadCsv.addEventListener("click", downloadCsv);
elements.copyLink.addEventListener("click", copyBriefLink);
elements.themeToggle.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
elements.mobileMenuButton.addEventListener("click", () => {
  const opening = elements.mobileNav.hidden;
  elements.mobileNav.hidden = !opening;
  elements.mobileMenuButton.setAttribute("aria-expanded", String(opening));
  elements.mobileMenuButton.setAttribute("aria-label", opening ? "Close navigation" : "Open navigation");
});
elements.dexFilter.addEventListener("change", () => { currentPage = 1; renderAll(); });
elements.pageSize.addEventListener("change", () => {
  pageSize = Number(elements.pageSize.value) || 10;
  currentPage = 1;
  renderTable();
});
elements.pagePrev.addEventListener("click", () => { currentPage = Math.max(1, currentPage - 1); renderTable(); });
elements.pageNext.addEventListener("click", () => { currentPage += 1; renderTable(); });
document.addEventListener("click", (event) => {
  const star = event.target.closest("[data-watch-key]");
  if (star) {
    event.preventDefault();
    toggleWatchlist(star.dataset.watchKey);
    return;
  }

  const recent = event.target.closest("[data-recent-query]");
  if (recent) {
    elements.tokenQuery.value = recent.dataset.recentAddress || recent.dataset.recentQuery;
    pendingPoolAddress = recent.dataset.recentPool || "";
    void searchLive(elements.tokenQuery.value.trim());
    return;
  }

  const poolButton = event.target.closest("[data-pool-index]");
  if (poolButton) {
    void selectPool(Number(poolButton.dataset.poolIndex));
    return;
  }

  const filterLink = event.target.closest("[data-pool-filter]");
  if (filterLink) {
    setPoolFilter(filterLink.dataset.poolFilter);
    if (elements.mobileNav.contains(filterLink)) {
      elements.mobileNav.hidden = true;
      elements.mobileMenuButton.setAttribute("aria-expanded", "false");
      elements.mobileMenuButton.setAttribute("aria-label", "Open navigation");
    }
    return;
  }

  const sortButton = event.target.closest("[data-sort-key]");
  if (sortButton) setSort(sortButton.dataset.sortKey);
});
document.querySelectorAll("[data-detail-tab]").forEach((tab) => tab.addEventListener("click", () => {
  document.querySelectorAll("[data-detail-tab]").forEach((item) => {
    const active = item === tab;
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
}));
document.addEventListener("keydown", (event) => {
  const target = event.target;
  const isEditing = target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
  if (event.key === "/" && !isEditing && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    elements.tokenQuery.focus();
  }
});
document.querySelectorAll("[data-period]").forEach((button) => button.addEventListener("click", () => setPeriod(button.dataset.period)));
document.querySelectorAll("[data-chart-range]").forEach((button) => button.addEventListener("click", () => setChartDays(button.dataset.chartRange)));
document.querySelectorAll("[data-analytics-view]").forEach((button) => button.addEventListener("click", () => setAnalyticsView(button.dataset.analyticsView)));

applyTheme((() => { try { return localStorage.getItem(THEME_STORAGE_KEY); } catch { return "light"; } })());
loadExample();
const sharedBrief = new URLSearchParams(window.location.hash.slice(1));
if (sharedBrief.has("token")) {
  elements.tokenQuery.value = sharedBrief.get("token") || "";
  pendingPoolAddress = sharedBrief.get("pool") || "";
  const sharedPeriod = sharedBrief.get("period");
  const sharedView = sharedBrief.get("view");
  const sharedDays = Number(sharedBrief.get("days"));
  if (["h1", "h6", "h24"].includes(sharedPeriod)) activePeriod = sharedPeriod;
  if (["price", "flow", "liquidity", "holders"].includes(sharedView)) analyticsView = sharedView;
  if ([7, 30].includes(sharedDays)) chartDays = sharedDays;
  document.querySelectorAll("[data-period]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.period === activePeriod)));
  document.querySelectorAll("[data-chart-range]").forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.chartRange) === chartDays)));
  renderAll();
  showMessage("Shared research view ready. Search to refresh this token’s live evidence.");
}
