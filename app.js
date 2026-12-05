const LT = globalThis.LongTail;
const $ = (selector) => document.querySelector(selector);

const els = {
  query: $("#token-query"),
  searchForm: $("#search-form"),
  searchButton: $("#search-button"),
  sampleButton: $("#sample-button"),
  message: $("#form-message"),
  dataState: $("#data-state"),
  statusDetail: $("#status-detail"),
  feedCaption: $("#feed-caption"),
  sampleBanner: $("#sample-banner"),
  findingTitle: $("#finding-title"),
  findingCard: $("#finding-card"),
  findingActions: $("#finding-actions"),
  observations: $("#observations"),
  chartTitle: $("#chart-title"),
  chartCaption: $("#chart-caption"),
  chartFrame: $("#chart-frame"),
  chartFootnote: $("#chart-footnote"),
  chartControls: $("#chart-controls"),
  contextPanel: $("#context-panel"),
  insightsPanel: $("#insights-panel"),
  holdersPanel: $("#holders-panel"),
  studyBody: $("#study-body"),
  resultsCaption: $("#results-caption"),
  resultsBody: $("#results-body"),
  mobileResults: $("#mobile-results"),
  pageCaption: $("#page-caption"),
  pageLabel: $("#page-label"),
  pagePrev: $("#page-prev"),
  pageNext: $("#page-next"),
  dexFilter: $("#dex-filter"),
  recentRow: $("#recent-row"),
  watchCount: $("#watchlist-count"),
  tableAttribution: $("#table-attribution"),
  walletForm: $("#wallet-form"),
  walletAddress: $("#wallet-address"),
  walletMessage: $("#wallet-message"),
  walletResults: $("#wallet-results"),
  connectWallet: $("#connect-wallet"),
  themeToggle: $("#theme-toggle"),
  menuButton: $("#menu-button"),
  mobileNav: $("#mobile-nav")
};

const state = {
  pools: [],
  selected: 0,
  sample: true,
  configured: false,
  plan: "unconfigured",
  feed: "sample",
  filter: "all",
  sortKey: "reserve",
  sortDir: "descending",
  page: 1,
  pageSize: 8,
  chartDays: 30,
  chartView: "price",
  holders: [],
  info: null,
  insights: [],
  insightsStatus: "sample",
  study: null,
  loading: false,
  poolLoading: false,
  updatedAt: "Illustrative sample",
  wallet: null
};

const WATCH_KEY = "long-tail-watchlist-v2";
const RECENT_KEY = "long-tail-recent-v2";
const THEME_KEY = "long-tail-theme-v1";
let watchlist = readList(WATCH_KEY);
let recent = readList(RECENT_KEY);
let selectionToken = 0;
const wallets = [];

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeList(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* keep going */ }
}

function showMessage(text, kind) {
  els.message.textContent = text || "";
  els.message.className = `form-message ${kind || ""}`.trim();
}

function current() {
  return state.pools[state.selected] || null;
}

function poolKey(pool) {
  return String(pool?.tokenAddress || pool?.id || "");
}

function attributionHtml() {
  return `<div class="attribution">
    <p class="powered-by">Powered by CoinGecko</p>
    <a class="lockup" href="https://www.coingecko.com/en/api?utm_source=longtailresearch&amp;utm_medium=referral" target="_blank" rel="noopener noreferrer">
      <img class="lockup-light" src="/brand/coingecko-lockup-light.svg" alt="CoinGecko" height="32">
      <img class="lockup-dark" src="/brand/coingecko-lockup-dark.svg" alt="" height="32">
    </a>
    <p class="onchain-credit">On-chain data provided by GeckoTerminal</p>
    <a class="lockup" href="https://www.geckoterminal.com/?utm_source=longtailresearch&amp;utm_medium=referral" target="_blank" rel="noopener noreferrer">
      <img class="lockup-light" src="/brand/geckoterminal-lockup-light.svg" alt="GeckoTerminal" height="28">
      <img class="lockup-dark" src="/brand/geckoterminal-lockup-dark.svg" alt="" height="28">
    </a>
  </div>`;
}

function logoHtml(pool) {
  const letters = LT.escapeHtml(String(pool.symbol || pool.tokenName || "?").slice(0, 2).toUpperCase());
  const image = LT.safeHttpsUrl(pool.imageUrl);
  return `<span class="pool-logo">${image ? `<img class="token-image" src="${LT.escapeHtml(image)}" alt="" loading="lazy">` : letters}</span>`;
}

function activeBrief() {
  const pool = current();
  if (!pool) return null;
  return LT.buildBrief(pool, {
    info: state.info,
    holders: state.holders,
    insights: state.insights,
    insightsStatus: state.insightsStatus,
    sample: state.sample,
    observedAt: state.updatedAt
  });
}

async function api(route, body) {
  const response = await fetch(route, {
    method: body ? "POST" : "GET",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || `The request failed (${response.status}).`);
  return result;
}

function setTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  document.querySelector('meta[name="theme-color"]').setAttribute("content", next === "dark" ? "#0d1217" : "#ffffff");
  const moon = document.querySelector(".icon-moon");
  const sun = document.querySelector(".icon-sun");
  if (moon) moon.hidden = next === "dark";
  if (sun) sun.hidden = next !== "dark";
  els.themeToggle.setAttribute("aria-label", `Switch to ${next === "dark" ? "light" : "dark"} mode`);
  try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
  renderChart();
}

function renderStatus() {
  els.dataState.className = `state-pill ${state.sample ? "sample" : "live"}`;
  els.dataState.textContent = state.sample ? "Illustrative sample" : `Live CoinGecko · ${state.plan}`;
  els.statusDetail.textContent = state.sample
    ? "No key is required to read the example. Add COINGECKO_API_KEY on the server for live pools."
    : `Solana on-chain data · updated ${state.updatedAt}`;
  els.sampleBanner.hidden = !state.sample;
  const labels = { sample: "Example desk", search: "Search results, not the whole market", trending: "Trending Solana pools", new: "Newest Solana pools", top: "Top Solana pools" };
  els.feedCaption.textContent = labels[state.feed] || "Pools";
  document.querySelectorAll("[data-feed]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.feed === state.feed));
  });
}

function renderFinding() {
  const brief = activeBrief();
  const actions = [
    ["export-card", "Save card"],
    ["share-x", "Share to X"],
    ["copy-link", "Copy link"],
    ["copy-blink", "Copy Blink"],
    ["download-csv", "Download CSV"]
  ];
  els.findingActions.innerHTML = actions.map(([id, label]) => `<button class="secondary-button" type="button" id="${id}">${label}</button>`).join("");
  if (!brief) {
    els.findingTitle.textContent = state.loading ? "Reading CoinGecko" : "No pool is open";
    els.findingCard.innerHTML = `<p class="muted">${state.loading ? "Waiting for CoinGecko. Sample figures are not left in their place." : "Search for a Solana token, or show the example."}</p>`;
    return;
  }
  els.findingTitle.textContent = brief.headline;
  document.title = `${brief.symbol} · Long Tail`;
  const facts = brief.cardFacts.map((fact) => `<article class="fact"><span>${LT.escapeHtml(fact.label)}</span><strong>${LT.escapeHtml(fact.value)}</strong><p>${LT.escapeHtml(fact.text)}</p><span class="cite">${LT.escapeHtml(fact.field)} · ${LT.escapeHtml(fact.endpoint)}</span></article>`).join("");
  els.findingCard.innerHTML = `
    <div class="finding-kicker"><span>${brief.sample ? "Example finding" : "Live finding"}</span><span>${LT.escapeHtml(brief.priceLabel)}</span></div>
    <div class="token-line">${logoHtml(current())}<div><h3>${LT.escapeHtml(brief.title)} <span>${LT.escapeHtml(brief.symbol)}</span></h3><p class="pool-meta">${LT.escapeHtml(brief.poolName)} · ${LT.escapeHtml(brief.dexName)}</p></div></div>
    <div class="fact-grid">${facts}</div>
    <p class="caveat-line">${LT.escapeHtml(brief.leadCaveat)} Addresses are not people.</p>
    ${attributionHtml()}`;
}

function renderObservations() {
  const brief = activeBrief();
  if (!brief) {
    els.observations.innerHTML = `<p class="empty-copy">The cited notes appear with the pool.</p>`;
    return;
  }
  els.observations.innerHTML = brief.facts.map((fact) => `<article class="observation"><h3>${LT.escapeHtml(fact.label)}</h3><p>${LT.escapeHtml(fact.text)}</p><span class="cite">${LT.escapeHtml(fact.field)} · ${LT.escapeHtml(fact.endpoint)}</span><p>${LT.escapeHtml(fact.caveat || "")}</p></article>`).join("");
}

function authorityText(value) {
  if (value === "not set") return "Not set";
  if (value === "set") return "Still set";
  return "Not returned";
}

function renderContext() {
  const info = state.info;
  const sampleNote = state.sample ? "Example context for the layout. These are not live GeckoTerminal scores." : "GeckoTerminal’s own fields. Long Tail does not turn them into a rating.";
  const score = info && LT.num(info.gtScore) !== null ? LT.num(info.gtScore).toFixed(0) : "Not returned";
  const count = info && LT.num(info.holderCount) !== null ? LT.formatCount(info.holderCount) : "Not returned";
  const top10 = info && LT.num(info.top10Share) !== null ? `${LT.num(info.top10Share).toFixed(1)}%` : "Not returned";
  els.contextPanel.innerHTML = `<article class="context-card"><p class="muted">${LT.escapeHtml(sampleNote)}</p>
    <div class="context-row"><span>GT score</span><strong>${LT.escapeHtml(score)}</strong></div>
    <div class="context-row"><span>Mint authority</span><strong>${LT.escapeHtml(authorityText(info?.mintAuthority))}</strong></div>
    <div class="context-row"><span>Freeze authority</span><strong>${LT.escapeHtml(authorityText(info?.freezeAuthority))}</strong></div>
    <div class="context-row"><span>Holder count</span><strong>${LT.escapeHtml(count)}</strong></div>
    <div class="context-row"><span>Top 10 share</span><strong>${LT.escapeHtml(top10)}</strong></div>
    <span class="cite">${LT.escapeHtml(info?.endpoint || "GET /onchain/networks/solana/tokens/{token}/info")}</span></article>`;

  if (state.insightsStatus === "sample") {
    els.insightsPanel.innerHTML = `<article class="context-card insight-card"><p class="eyebrow">CoinGecko AI insight</p><p>Coin Insights show up here on an Analyst plan or above, labeled as CoinGecko’s note. This example does not invent one.</p></article>`;
  } else if (state.insightsStatus === "loading") {
    els.insightsPanel.innerHTML = `<article class="context-card"><p class="muted">Checking Coin Insights.</p></article>`;
  } else if (state.insightsStatus === "unavailable") {
    els.insightsPanel.innerHTML = `<article class="context-card insight-card"><p class="eyebrow">CoinGecko AI insight</p><p>Coin Insights did not load. They need an Analyst plan or above, and a CoinGecko coin id on the token. Nothing was filled in.</p><span class="cite">GET /insights</span></article>`;
  } else if (!state.insights.length) {
    els.insightsPanel.innerHTML = `<article class="context-card insight-card"><p class="eyebrow">CoinGecko AI insight</p><p>No Coin Insight was returned for this coin.</p><span class="cite">GET /insights</span></article>`;
  } else {
    els.insightsPanel.innerHTML = state.insights.map((insight) => `<article class="context-card insight-card"><p class="eyebrow">CoinGecko AI insight · not a Long Tail finding</p><h3>${LT.escapeHtml(insight.title)}</h3><p>${LT.escapeHtml(insight.description)}</p><span class="cite">GET /insights · ${LT.escapeHtml(insight.postedAt || "")}</span></article>`).join("");
  }

  if (state.poolLoading) {
    els.holdersPanel.innerHTML = `<article class="context-card"><p class="muted">Reading the holder snapshot.</p></article>`;
    return;
  }
  if (!state.holders.length) {
    els.holdersPanel.innerHTML = `<article class="context-card"><h3>Holder concentration</h3><p class="muted">${LT.escapeHtml(state.holderMessage || "No top-address snapshot was returned. Addresses would not be people even if they were.")}</p></article>`;
    return;
  }
  const distribution = state.holders[0]?.kind === "bucket";
  const share = state.holders.reduce((sum, holder) => sum + (LT.num(holder.percentage) || 0), 0);
  const rows = state.holders.slice(0, 8).map((holder, index) => {
    const percent = Math.max(0, LT.num(holder.percentage) || 0);
    return `<div class="holder-row"><span>${LT.escapeHtml(holder.label || `Address ${index + 1}`)} · ${LT.escapeHtml(LT.shortenAddress(holder.address))}</span><strong>${percent.toFixed(1)}%</strong></div>`;
  }).join("");
  const holderIntro = distribution
    ? (state.holderMessage || "Supply distribution from CoinGecko token info. Individual wallets are not included on this plan.")
    : `Top ${state.holders.length} addresses combine to ${share.toFixed(1)}%.`;
  const holderCite = distribution
    ? "holders.distribution_percentage · GET /onchain/networks/solana/tokens/{token}/info"
    : "holders[].percentage · GET /onchain/networks/solana/tokens/{token}/top_holders";
  els.holdersPanel.innerHTML = `<article class="context-card"><h3>Holder concentration</h3><p>${LT.escapeHtml(holderIntro)}</p><div class="holder-track" role="img" aria-label="${LT.escapeHtml(holderIntro)}">${state.holders.slice(0, 8).map((holder) => `<i style="width:${Math.max(0, Math.min(100, LT.num(holder.percentage) || 0))}%"></i>`).join("")}</div>${rows}<p class="footnote">Addresses are not people. Pool and program accounts can sit near the top.</p><span class="cite">${holderCite}</span></article>`;
}

function chartColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    up: styles.getPropertyValue("--chart-up").trim(),
    down: styles.getPropertyValue("--chart-down").trim(),
    grid: styles.getPropertyValue("--chart-grid").trim(),
    label: styles.getPropertyValue("--chart-label").trim(),
    volume: styles.getPropertyValue("--chart-volume").trim()
  };
}

function renderChart() {
  const pool = current();
  document.querySelectorAll("[data-chart-view]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.chartView === state.chartView));
  });
  document.querySelectorAll("[data-chart-range]").forEach((button) => {
    button.setAttribute("aria-pressed", String(Number(button.dataset.chartRange) === state.chartDays));
  });
  els.chartControls.hidden = state.chartView !== "price";
  if (!pool) {
    els.chartFrame.innerHTML = `<p class="chart-empty">Open a pool to see its history.</p>`;
    return;
  }
  if (state.chartView === "flow") return renderFlow(pool);
  if (state.chartView === "liquidity") return renderLiquidity(pool);
  if (state.chartView === "holders") return renderHolderChart();
  const rows = (pool.history || []).slice(-state.chartDays);
  els.chartTitle.textContent = "Price and volume";
  els.chartCaption.textContent = rows.length ? "Daily open, high, low, close, and volume" : "Candles appear when the pool OHLCV call returns";
  els.chartFootnote.textContent = state.sample
    ? "Illustrative candles. Not a live CoinGecko series."
    : `GET /onchain/networks/solana/pools/{pool}/ohlcv/day · ${state.updatedAt}`;
  if (rows.length < 2) {
    els.chartFrame.innerHTML = `<p class="chart-empty">Historical candles were not returned for this pool. The finding above still uses the current pool fields.</p>`;
    return;
  }
  const colors = chartColors();
  const width = 680;
  const height = 230;
  const left = 58;
  const right = 12;
  const top = 12;
  const bottom = 28;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const highs = rows.map((row) => LT.num(row.high) ?? LT.num(row.close));
  const lows = rows.map((row) => LT.num(row.low) ?? LT.num(row.close));
  const min = Math.min(...lows);
  const max = Math.max(...highs);
  const span = Math.max(max - min, Math.abs(max) * 0.04, 1e-12);
  const maxVolume = Math.max(...rows.map((row) => LT.num(row.volume) || 0), 1);
  const step = plotWidth / rows.length;
  const y = (price) => top + ((max - price) / span) * plotHeight * 0.72;
  const grid = [0, 1, 2].map((index) => {
    const gy = top + (plotHeight * 0.72 / 2) * index;
    const label = max - (span / 2) * index;
    return `<line x1="${left}" x2="${width - right}" y1="${gy}" y2="${gy}" stroke="${colors.grid}"></line><text x="4" y="${gy + 4}" fill="${colors.label}" font-size="11" font-family="Inter, sans-serif">${LT.escapeHtml(LT.preciseUsd(label))}</text>`;
  }).join("");
  const marks = rows.map((row, index) => {
    const cx = left + step * index + step / 2;
    const up = (LT.num(row.close) || 0) >= (LT.num(row.open) || 0);
    const color = up ? colors.up : colors.down;
    const volume = LT.num(row.volume) || 0;
    const barHeight = (volume / maxVolume) * plotHeight * 0.18;
    const bodyTop = Math.min(y(LT.num(row.open) ?? row.close), y(row.close));
    const bodyHeight = Math.max(1.5, Math.abs(y(LT.num(row.open) ?? row.close) - y(row.close)));
    const candleWidth = Math.max(3, Math.min(10, step * 0.55));
    return `<rect x="${(cx - step * 0.28).toFixed(1)}" y="${(top + plotHeight - barHeight).toFixed(1)}" width="${Math.max(2, step * 0.5).toFixed(1)}" height="${barHeight.toFixed(1)}" fill="${colors.volume}"></rect><line x1="${cx}" x2="${cx}" y1="${y(LT.num(row.high) ?? row.close)}" y2="${y(LT.num(row.low) ?? row.close)}" stroke="${color}"></line><rect x="${(cx - candleWidth / 2).toFixed(1)}" y="${bodyTop.toFixed(1)}" width="${candleWidth.toFixed(1)}" height="${bodyHeight.toFixed(1)}" fill="${color}"></rect>`;
  }).join("");
  els.chartFrame.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Daily price and volume for ${LT.escapeHtml(pool.tokenName)}">${grid}${marks}</svg>`;
}

function renderFlow(pool) {
  const tx = pool.transactions?.h24 || {};
  const buys = LT.num(tx.buys);
  const sells = LT.num(tx.sells);
  els.chartTitle.textContent = "Swap counts";
  els.chartCaption.textContent = "Buy and sell counts for 24 hours";
  els.chartFootnote.textContent = "transactions.h24.buys and transactions.h24.sells. Counts are swaps, not people.";
  if (buys === null && sells === null) {
    els.chartFrame.innerHTML = `<p class="chart-empty">Swap counts were not returned for this pool.</p>`;
    return;
  }
  const max = Math.max(buys || 0, sells || 0, 1);
  els.chartFrame.innerHTML = `<div class="metric-row"><div><span>Buys</span><strong>${LT.formatCount(buys)}</strong></div><div class="bar"><span class="up" style="width:${((buys || 0) / max) * 100}%"></span></div></div><div class="metric-row"><div><span>Sells</span><strong>${LT.formatCount(sells)}</strong></div><div class="bar"><span class="down" style="width:${((sells || 0) / max) * 100}%"></span></div></div><p class="footnote">Buyer addresses ${LT.formatCount(tx.buyers)} · seller addresses ${LT.formatCount(tx.sellers)}</p>`;
}

function renderLiquidity(pool) {
  const volume = LT.num(pool.volume?.h24);
  const reserve = LT.num(pool.reserve);
  const max = Math.max(volume || 0, reserve || 0, 1);
  const ratio = volume !== null && reserve > 0 ? volume / reserve : null;
  els.chartTitle.textContent = "Volume against reserve";
  els.chartCaption.textContent = "A 24-hour flow beside a current snapshot";
  els.chartFootnote.textContent = "volume_usd.h24 and reserve_in_usd. Liquidity is not a guaranteed exit price.";
  els.chartFrame.innerHTML = `<p class="finding-headline">${ratio === null ? "Not available" : `${ratio.toFixed(2)}×`}</p><div class="metric-row"><div><span>24h volume</span><strong>${LT.compactUsd(volume)}</strong></div><div class="bar"><span class="neutral" style="width:${((volume || 0) / max) * 100}%"></span></div></div><div class="metric-row"><div><span>Current reserve</span><strong>${LT.compactUsd(reserve)}</strong></div><div class="bar"><span class="up" style="width:${((reserve || 0) / max) * 100}%"></span></div></div>`;
}

function renderHolderChart() {
  els.chartTitle.textContent = "Largest addresses";
  els.chartCaption.textContent = "Share of the provider snapshot";
  els.chartFootnote.textContent = "Addresses are not people.";
  if (!state.holders.length) {
    els.chartFrame.innerHTML = `<p class="chart-empty">No holder snapshot is available for this view.</p>`;
    return;
  }
  els.chartFrame.innerHTML = state.holders.slice(0, 5).map((holder, index) => {
    const percent = Math.max(0, Math.min(100, LT.num(holder.percentage) || 0));
    return `<div class="metric-row"><div><span>${LT.escapeHtml(holder.label || `Address ${index + 1}`)}</span><strong>${percent.toFixed(1)}%</strong></div><div class="bar"><span class="neutral" style="width:${percent}%"></span></div></div>`;
  }).join("");
}

function change7d(pool) {
  const provided = LT.num(pool.priceChange?.d7);
  if (provided !== null) return provided;
  const rows = (pool.history || []).filter((row) => LT.num(row.close) !== null);
  if (rows.length < 2) return null;
  const latest = rows[rows.length - 1];
  const cutoff = latest.timestamp - 7 * 86400;
  const earlier = rows.find((row) => row.timestamp >= cutoff) || rows[0];
  if (!earlier.close) return null;
  return ((latest.close / earlier.close) - 1) * 100;
}

function sparkline(pool) {
  const values = (pool.history || []).slice(-7).map((row) => LT.num(row.close)).filter((value) => value !== null);
  if (values.length < 2) return `<span class="muted">—</span>`;
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || Math.abs(high) * 0.01 || 1;
  const points = values.map((value, index) => `${(index / (values.length - 1)) * 76 + 2},${24 - ((value - low) / span) * 18}`).join(" ");
  const color = values.at(-1) >= values[0] ? "var(--up)" : "var(--down)";
  return `<svg class="spark" viewBox="0 0 80 28" aria-hidden="true"><polyline points="${points}" fill="none" stroke="${color}" stroke-width="2"></polyline></svg>`;
}

function visiblePools() {
  let rows = state.pools.map((pool, index) => ({ pool, index }));
  if (state.filter === "gainers") rows = rows.filter(({ pool }) => (LT.num(pool.priceChange?.h24) || 0) > 0);
  if (state.filter === "losers") rows = rows.filter(({ pool }) => (LT.num(pool.priceChange?.h24) || 0) < 0);
  if (state.filter === "new") rows = rows.filter(({ pool }) => {
    const created = Date.parse(pool.createdAt || "");
    return Number.isFinite(created) && Date.now() - created <= 30 * 86400000;
  });
  if (state.filter === "watchlist") rows = rows.filter(({ pool }) => watchlist.includes(poolKey(pool)));
  if (els.dexFilter.value !== "all") rows = rows.filter(({ pool }) => pool.dexName === els.dexFilter.value);
  const valueOf = (pool) => ({
    name: String(pool.tokenName || "").toLowerCase(),
    price: LT.num(pool.price),
    h1: LT.num(pool.priceChange?.h1),
    h24: LT.num(pool.priceChange?.h24),
    d7: change7d(pool),
    volume: LT.num(pool.volume?.h24),
    reserve: LT.num(pool.reserve)
  })[state.sortKey];
  rows.sort((left, right) => {
    const a = valueOf(left.pool);
    const b = valueOf(right.pool);
    if (a === null || a === undefined) return 1;
    if (b === null || b === undefined) return -1;
    const compared = typeof a === "string" ? a.localeCompare(b) : a - b;
    return compared * (state.sortDir === "ascending" ? 1 : -1);
  });
  return rows;
}

function renderTable() {
  const dexes = [...new Set(state.pools.map((pool) => pool.dexName).filter(Boolean))].sort();
  const currentDex = els.dexFilter.value;
  els.dexFilter.innerHTML = `<option value="all">All venues</option>${dexes.map((dex) => `<option value="${LT.escapeHtml(dex)}">${LT.escapeHtml(dex)}</option>`).join("")}`;
  if ([...els.dexFilter.options].some((option) => option.value === currentDex)) els.dexFilter.value = currentDex;
  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.filter === state.filter));
  });
  els.watchCount.textContent = String(watchlist.length);
  const visible = visiblePools();
  const pages = Math.max(1, Math.ceil(visible.length / state.pageSize));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * state.pageSize;
  const page = visible.slice(start, start + state.pageSize);
  if (state.loading) {
    const skeleton = `<tr><td colspan="10"><span class="skeleton"></span></td></tr>`.repeat(4);
    els.resultsBody.innerHTML = skeleton;
    els.mobileResults.innerHTML = `<tr><td colspan="3"><span class="skeleton"></span></td></tr>`.repeat(4);
  } else if (!page.length) {
    const empty = state.pools.length ? "Nothing in this filter." : "No pools in this view.";
    els.resultsBody.innerHTML = `<tr><td colspan="10">${empty}</td></tr>`;
    els.mobileResults.innerHTML = `<tr><td colspan="3">${empty}</td></tr>`;
  } else {
    els.resultsBody.innerHTML = page.map(({ pool, index }) => rowHtml(pool, index)).join("");
    els.mobileResults.innerHTML = page.map(({ pool, index }) => mobileRow(pool, index)).join("");
  }
  els.pageCaption.textContent = visible.length ? `${start + 1}–${Math.min(start + state.pageSize, visible.length)} of ${visible.length}` : "0 pools";
  els.pageLabel.textContent = `${state.page} / ${pages}`;
  els.pagePrev.disabled = state.page <= 1;
  els.pageNext.disabled = state.page >= pages;
  els.resultsCaption.textContent = state.sample
    ? "Illustrative pools. The names are real and the figures are not."
    : `${state.pools.length} pools from ${current()?.sourceEndpoint || "CoinGecko"}.`;
  document.querySelectorAll("[data-sort]").forEach((button) => {
    const header = button.closest("th");
    if (header) header.setAttribute("aria-sort", button.dataset.sort === state.sortKey ? state.sortDir : "none");
  });
  els.recentRow.hidden = recent.length === 0;
  els.recentRow.innerHTML = recent.slice(0, 6).map((item) => `<button type="button" data-recent="${LT.escapeHtml(item.address)}">${LT.escapeHtml(item.symbol || item.name)}</button>`).join("");
  els.tableAttribution.innerHTML = attributionHtml();
}

function rowHtml(pool, index) {
  const watched = watchlist.includes(poolKey(pool));
  const tx = pool.transactions?.h24 || {};
  const buyers = LT.num(tx.buyers) === null ? "—" : LT.formatCount(tx.buyers);
  const sellers = LT.num(tx.sellers) === null ? "—" : LT.formatCount(tx.sellers);
  return `<tr class="${index === state.selected ? "selected" : ""}">
    <td><button class="star-button" type="button" data-watch="${LT.escapeHtml(poolKey(pool))}" aria-pressed="${watched}" aria-label="${watched ? "Remove from" : "Save to"} watchlist">${watched ? "★" : "☆"}</button></td>
    <td><button class="pool-button" type="button" data-pool="${index}">${logoHtml(pool)}<span class="pool-copy"><strong>${LT.escapeHtml(pool.tokenName)} ${LT.escapeHtml(pool.symbol)}</strong><span class="pool-meta">${LT.escapeHtml(pool.poolName)} · ${LT.escapeHtml(pool.dexName)}</span></span></button></td>
    <td>${LT.preciseUsd(pool.price)}</td>
    <td class="${signClass(pool.priceChange?.h1)}">${LT.formatPct(pool.priceChange?.h1)}</td>
    <td class="${signClass(pool.priceChange?.h24)}">${LT.formatPct(pool.priceChange?.h24)}</td>
    <td class="${signClass(change7d(pool))}">${LT.formatPct(change7d(pool))}</td>
    <td>${LT.compactUsd(pool.volume?.h24)}</td>
    <td>${LT.compactUsd(pool.reserve)}</td>
    <td>${buyers} / ${sellers}</td>
    <td>${sparkline(pool)}</td>
  </tr>`;
}

function mobileRow(pool, index) {
  return `<tr class="${index === state.selected ? "selected" : ""}"><td><button class="pool-button" type="button" data-pool="${index}">${logoHtml(pool)}<span class="pool-copy"><strong>${LT.escapeHtml(pool.symbol)}</strong><span class="pool-meta">${LT.escapeHtml(pool.dexName)}</span></span></button></td><td>${LT.preciseUsd(pool.price)}</td><td class="${signClass(pool.priceChange?.h24)}">${LT.formatPct(pool.priceChange?.h24)}</td></tr>`;
}

function signClass(value) {
  const amount = LT.num(value);
  if (amount === null || amount === 0) return "";
  return amount > 0 ? "positive" : "negative";
}

function renderStudy() {
  const study = state.study;
  if (!study) {
    els.studyBody.innerHTML = `<p class="muted">The age study has not loaded.</p>`;
    return;
  }
  if (study.sample && !state.sample) {
    els.studyBody.innerHTML = `<p class="muted">Reading the pool-age study from CoinGecko. Example counts stay off this view.</p>`;
    return;
  }
  if (study.error) {
    els.studyBody.innerHTML = `<p class="form-message error">${LT.escapeHtml(study.error)}</p><button class="secondary-button" type="button" id="retry-study">Try the study again</button>`;
    return;
  }
  const banner = study.sample
    ? `<p class="sample-banner"><strong>Illustrative sample.</strong> ${LT.escapeHtml(study.note)}</p>`
    : `<p class="note-banner">${LT.escapeHtml(study.note)}</p>`;
  const cards = study.cohorts.map((cohort) => {
    const width = cohort.liquidShare === null ? 0 : Math.round(cohort.liquidShare * 100);
    const headline = cohort.listed ? `${cohort.liquid} of ${cohort.listed}` : "None returned";
    const venues = cohort.venues.length ? `<details class="venues"><summary>Venues in this band</summary><table class="venue-table"><thead><tr><th>Venue</th><th>Launch-style</th><th>Listed</th><th>Still liquid</th></tr></thead><tbody>${cohort.venues.map((venue) => `<tr><td>${LT.escapeHtml(venue.name)}</td><td>${venue.launchVenue ? "Name match" : "No"}</td><td>${venue.listed}</td><td>${venue.liquid}</td></tr>`).join("")}</tbody></table></details>` : "";
    return `<article class="cohort"><h3>${LT.escapeHtml(cohort.label)}</h3><strong>${headline}</strong><p class="muted">${cohort.listed ? "still have at least $10k reserve" : "CoinGecko returned no pools for this band."}</p><div class="share-bar" role="img" aria-label="${headline} still liquid"><span style="width:${width}%"></span></div><p>${cohort.listed ? `${cohort.active} of ${cohort.listed} still traded at least $1k in 24 hours.` : ""}</p><p class="footnote">Median reserve ${LT.compactUsd(cohort.medianReserve)}</p>${venues}</article>`;
  }).join("");
  els.studyBody.innerHTML = `${banner}<p class="cite">${LT.escapeHtml(study.sourceEndpoint)}${study.limited ? " · megafilter fallback" : ""}</p><div class="cohort-grid">${cards}</div>${attributionHtml()}`;
}

function renderAll() {
  renderStatus();
  renderFinding();
  renderObservations();
  renderContext();
  renderChart();
  renderStudy();
  renderTable();
}

function loadExample() {
  selectionToken += 1;
  state.pools = LT.samplePools();
  state.selected = 0;
  state.sample = true;
  state.feed = "sample";
  state.filter = "all";
  state.page = 1;
  state.loading = false;
  state.poolLoading = false;
  state.holders = state.pools[0].holders;
  state.info = state.pools[0].info;
  state.insights = [];
  state.insightsStatus = "sample";
  state.study = LT.sampleStudy();
  state.updatedAt = "Illustrative sample";
  state.marketPools = null;
  state.marketWarning = "";
  els.dexFilter.value = "all";
  els.query.value = "";
  showMessage("Example loaded. The names are real. The market figures are not.", "success");
  renderAll();
}

async function selectPool(index) {
  if (!state.pools[index]) return;
  state.selected = index;
  const pool = current();
  const token = ++selectionToken;
  recordRecent(pool);
  if (state.sample || !pool.poolAddress || !pool.tokenAddress) {
    state.holders = pool.holders || [];
    state.info = pool.info || null;
    state.insights = [];
    state.insightsStatus = state.sample ? "sample" : "empty";
    state.poolLoading = false;
    renderAll();
    history.replaceState(null, "", shareHash());
    return;
  }
  state.poolLoading = true;
  state.holders = [];
  state.info = null;
  state.insights = [];
  state.insightsStatus = "loading";
  renderAll();
  const [candles, tokenResult] = await Promise.all([
    api("/api/ohlcv", { poolAddress: pool.poolAddress, tokenAddress: pool.tokenAddress, limit: 30 }).catch(() => ({ rows: [] })),
    api("/api/token", { tokenAddress: pool.tokenAddress }).catch(() => null)
  ]);
  if (token !== selectionToken) return;
  pool.history = candles.rows || candles.candles || [];
  state.holders = tokenResult?.holders || [];
  state.holderMessage = tokenResult?.holderMessage || "";
  state.info = tokenResult ? {
    gtScore: tokenResult.gtScore,
    mintAuthority: tokenResult.mintAuthority,
    freezeAuthority: tokenResult.freezeAuthority,
    holderCount: tokenResult.holderCount,
    top10Share: tokenResult.top10Share,
    coinId: tokenResult.coinId || "",
    imageUrl: tokenResult.imageUrl || "",
    endpoint: "GET /onchain/networks/solana/tokens/{token}/info",
    sample: false
  } : null;
  if (state.info?.imageUrl && !LT.safeHttpsUrl(pool.imageUrl)) pool.imageUrl = state.info.imageUrl;
  if (candles.warning) showMessage(candles.warning);
  if (state.info?.coinId) {
    const insightPayload = await api("/api/insights", { coinId: state.info.coinId }).catch(() => ({ insights: [], insightsStatus: "unavailable" }));
    if (token !== selectionToken) return;
    state.insights = insightPayload.insights || [];
    state.insightsStatus = insightPayload.insightsStatus || (state.insights.length ? "ready" : "empty");
  } else {
    state.insightsStatus = "empty";
  }
  state.poolLoading = false;
  state.updatedAt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
  renderAll();
  history.replaceState(null, "", shareHash());
}

function recordRecent(pool) {
  if (state.sample || !pool.tokenAddress) return;
  recent = [{ address: pool.tokenAddress, name: pool.tokenName, symbol: pool.symbol }, ...recent.filter((item) => item.address !== pool.tokenAddress)].slice(0, 8);
  writeList(RECENT_KEY, recent);
}

function poolsForFeed(pools, feed) {
  if (feed === "new") return pools.filter((pool) => pool.listedAsNew);
  if (feed === "top") return pools.filter((pool) => pool.listedAsTop);
  if (feed === "trending") return pools.filter((pool) => pool.listedAsTrending);
  return pools;
}

async function showLiveFeed(feed) {
  if (!state.configured) {
    showMessage("Live feeds need COINGECKO_API_KEY on the server. You are still looking at the illustrative sample.", "error");
    return;
  }
  const previous = { pools: state.pools, sample: state.sample, selected: state.selected, feed: state.feed };
  state.loading = true;
  showMessage("Reading CoinGecko…");
  renderTable();
  try {
    if (!state.marketPools) {
      const payload = await api("/api/markets");
      state.marketPools = payload.pools || [];
      state.marketWarning = payload.warning || "";
      if (payload.warning) showMessage(payload.warning);
    }
    const visible = poolsForFeed(state.marketPools, feed);
    state.holders = [];
    state.info = null;
    state.insights = [];
    state.insightsStatus = "loading";
    state.pools = visible;
    state.sample = false;
    state.feed = feed;
    state.filter = "all";
    state.page = 1;
    state.selected = 0;
    state.loading = false;
    state.updatedAt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
    if (!state.pools.length) {
      showMessage("CoinGecko returned no pools for that feed. No sample figures were substituted.", "error");
      renderAll();
      return;
    }
    if (!state.marketWarning) showMessage("", "");
    renderAll();
    await selectPool(0);
  } catch (error) {
    state.loading = false;
    state.pools = previous.pools;
    state.sample = previous.sample;
    state.selected = previous.selected;
    state.feed = previous.feed;
    renderAll();
    showMessage(error.message, "error");
  }
}

async function loadStudy() {
  if (!state.configured) {
    state.study = LT.sampleStudy();
    renderStudy();
    return;
  }
  try {
    state.study = await api("/api/study");
  } catch (error) {
    state.study = { error: error.message || "The study could not be loaded.", sample: false };
  }
  renderStudy();
}

async function search(query) {
  const text = query.trim();
  if (!text) {
    showMessage("Enter a token name, symbol, or mint address.", "error");
    els.query.focus();
    return;
  }
  if (!state.configured) {
    showMessage("Live search needs COINGECKO_API_KEY on the server. The illustrative sample is still on screen, and it is still labeled as a sample.", "error");
    return;
  }
  els.searchButton.disabled = true;
  state.loading = true;
  renderTable();
  try {
    const payload = await api("/api/search", { query: text });
    state.holders = [];
    state.info = null;
    state.insights = [];
    state.insightsStatus = "loading";
    state.pools = payload.pools || [];
    state.sample = false;
    state.feed = "search";
    state.filter = "all";
    state.page = 1;
    state.loading = false;
    state.selected = 0;
    state.updatedAt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
    if (!state.pools.length) {
      state.holders = [];
      state.info = null;
      state.insightsStatus = "empty";
      showMessage("No Solana pool matched. Sample figures were not filled in.", "error");
      renderAll();
      return;
    }
    showMessage(`CoinGecko returned ${state.pools.length} ${state.pools.length === 1 ? "pool" : "pools"}.`, "success");
    renderAll();
    await selectPool(0);
  } catch (error) {
    state.loading = false;
    renderAll();
    showMessage(error.message, "error");
  } finally {
    els.searchButton.disabled = false;
  }
}

function shareHash() {
  const pool = current();
  if (!pool) return "#finding";
  if (state.sample) return "#example";
  const params = new URLSearchParams({ token: pool.tokenAddress || "", pool: pool.poolAddress || "" });
  return `#${params.toString()}`;
}

function shareUrl() {
  const url = new URL(window.location.href);
  url.hash = shareHash();
  return url.toString();
}

function blinkUrl() {
  const pool = current();
  if (!pool?.tokenAddress) return "";
  const url = new URL(`/brief/${pool.tokenAddress}`, window.location.origin);
  return url.toString();
}

async function copyText(value, success) {
  try {
    await navigator.clipboard.writeText(value);
    showMessage(success, "success");
  } catch {
    showMessage("Clipboard access is unavailable. Copy the address from the page.", "error");
  }
}

function downloadCsv() {
  const brief = activeBrief();
  if (!brief) return;
  const rows = [["label", "value", "text", "field", "endpoint", "caveat"]];
  brief.facts.forEach((fact) => rows.push([fact.label, fact.value, fact.text, fact.field, fact.endpoint, fact.caveat || ""]));
  rows.push(["mode", brief.sample ? "illustrative sample" : "CoinGecko", "", "", "", ""]);
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${String(brief.symbol || "token").toLowerCase()}-long-tail-finding.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text || "").split(" ");
  let line = "";
  let cursor = y;
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = next;
    }
  });
  if (line) ctx.fillText(line, x, cursor);
  return cursor;
}

async function exportCard() {
  const brief = activeBrief();
  if (!brief) return;
  if (document.fonts?.ready) await document.fonts.ready.catch(() => {});
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(0, 0, 1200, 675);
  ctx.fillStyle = "#4BCC00";
  ctx.fillRect(0, 0, 14, 675);
  ctx.fillStyle = "#0F172A";
  ctx.font = "700 28px Inter, sans-serif";
  ctx.fillText("Long Tail", 48, 58);
  ctx.font = "500 18px Inter, sans-serif";
  ctx.fillStyle = "#64748B";
  ctx.fillText("A finding, not a rating", 190, 58);
  if (brief.sample) {
    ctx.fillStyle = "#FFDD33";
    roundRect(ctx, 860, 32, 292, 36, 18);
    ctx.fill();
    ctx.fillStyle = "#0D1217";
    ctx.font = "600 16px Inter, sans-serif";
    ctx.fillText("Illustrative sample", 888, 56);
  }
  ctx.fillStyle = "#334155";
  ctx.font = "600 18px Inter, sans-serif";
  ctx.fillText(`${brief.title} · ${brief.symbol} · ${brief.dexName}`, 48, 112);
  ctx.fillStyle = "#0F172A";
  ctx.font = "700 40px Inter, sans-serif";
  const headlineBottom = wrapText(ctx, brief.headline, 48, 170, 1080, 48);
  ctx.font = "400 20px Inter, sans-serif";
  ctx.fillStyle = "#334155";
  let cursor = headlineBottom + 36;
  brief.cardFacts.forEach((fact) => {
    ctx.fillStyle = "#0F172A";
    ctx.font = "700 28px Inter, sans-serif";
    ctx.fillText(fact.value, 48, cursor);
    ctx.font = "500 18px Inter, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText(fact.label, 250, cursor);
    cursor += 26;
    ctx.font = "400 15px Inter, sans-serif";
    ctx.fillStyle = "#64748B";
    ctx.fillText(`${fact.field} · ${fact.endpoint}`, 48, cursor);
    cursor += 36;
  });
  ctx.fillStyle = "#334155";
  ctx.font = "400 18px Inter, sans-serif";
  wrapText(ctx, brief.leadCaveat, 48, Math.min(cursor + 10, 520), 1080, 26);
  ctx.fillStyle = "#0F172A";
  ctx.font = "600 16px Inter, sans-serif";
  ctx.fillText("On-chain data provided by GeckoTerminal", 48, 628);
  ctx.fillText("Powered by CoinGecko", 620, 628);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    showMessage("This browser could not build the card image.", "error");
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${String(brief.symbol || "token").toLowerCase()}-long-tail-finding.png`;
  link.click();
  URL.revokeObjectURL(url);
  showMessage("Finding card saved. Attach the PNG when you post.", "success");
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function shareToX() {
  const brief = activeBrief();
  if (!brief) return;
  const intent = new URL("https://twitter.com/intent/tweet");
  intent.searchParams.set("text", brief.tweet);
  intent.searchParams.set("url", shareUrl());
  window.open(intent.toString(), "_blank", "noopener,noreferrer");
}

async function researchWallet(address) {
  const cleaned = address.trim();
  if (!LT.isSolanaAddress(cleaned)) {
    els.walletMessage.textContent = "Enter a Solana address. This read does not accept a private key.";
    els.walletMessage.className = "form-message error";
    return;
  }
  els.walletMessage.textContent = "Reading public token accounts. Nothing is being signed.";
  els.walletMessage.className = "form-message";
  els.walletResults.innerHTML = `<p class="skeleton"></p>`;
  try {
    const payload = await api("/api/wallet", { address: cleaned });
    state.wallet = payload;
    const cards = payload.tokens.length ? payload.tokens.map((token) => `<article class="wallet-card"><div><strong>${LT.escapeHtml(token.symbol || LT.shortenAddress(token.mint))}</strong><p class="muted">${LT.escapeHtml(token.name || token.mint)}</p><p>${LT.formatCount(token.amount)} tokens${token.value !== null ? ` · ${LT.compactUsd(token.value)}` : ""}</p></div><button class="secondary-button" type="button" data-mint="${LT.escapeHtml(token.mint)}">Open brief</button></article>`).join("") : `<p class="empty-copy">No positive token balance came back. SOL may still be there.</p>`;
    els.walletResults.innerHTML = `<p class="footnote">${LT.escapeHtml(payload.note)} SOL balance ${payload.sol === null ? "not returned" : payload.sol.toFixed(4)}.</p><div class="wallet-list">${cards}</div>${payload.priced ? attributionHtml() : `<p class="footnote">Balances are from Solana RPC. Dollar values need a CoinGecko key and were not invented.</p>`}`;
    els.walletMessage.textContent = payload.priced ? "Holdings read. Prices are CoinGecko token prices where the call succeeded." : "Holdings read from Solana. Prices are omitted because CoinGecko is not configured.";
    els.walletMessage.className = "form-message success";
  } catch (error) {
    els.walletResults.innerHTML = "";
    els.walletMessage.textContent = error.message;
    els.walletMessage.className = "form-message error";
  }
}

async function connectAndRead() {
  try {
    const standard = wallets.find((wallet) => wallet.features && wallet.features["standard:connect"]);
    let address = "";
    if (standard) {
      const connect = standard.features["standard:connect"].connect;
      const result = await connect();
      const account = result?.accounts?.[0] || standard.accounts?.[0];
      address = account?.address || "";
    } else if (window.phantom?.solana?.connect || window.solana?.connect) {
      const provider = window.phantom?.solana || window.solana;
      const response = await provider.connect();
      const key = response?.publicKey || provider.publicKey;
      address = typeof key?.toString === "function" ? key.toString() : "";
    } else {
      throw new Error("No wallet was found in this browser. Paste a public address instead. Nothing will be signed.");
    }
    if (!address) throw new Error("The wallet did not share a public address.");
    els.walletAddress.value = address;
    await researchWallet(address);
  } catch (error) {
    els.walletMessage.textContent = error.message || "The wallet connection stopped.";
    els.walletMessage.className = "form-message error";
  }
}

function registerWallet(wallet) {
  if (!wallet || wallets.includes(wallet)) return;
  wallets.push(wallet);
  els.connectWallet.textContent = "Connect wallet";
}

window.addEventListener("wallet-standard:register-wallet", (event) => {
  if (typeof event.detail === "function") event.detail({ register: registerWallet });
});

function sharedToken() {
  const path = window.location.pathname.match(/^\/brief\/([^/]+)\/?$/);
  if (path) return decodeURIComponent(path[1]);
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash || hash === "example" || hash === "finding") return "";
  return new URLSearchParams(hash).get("token") || "";
}

async function boot() {
  let stored = "light";
  try { stored = localStorage.getItem(THEME_KEY) || "light"; } catch { /* ignore */ }
  setTheme(stored);
  loadExample();
  try {
    window.dispatchEvent(new Event("wallet-standard:app-ready"));
  } catch { /* ignore */ }
  try {
    const status = await api("/api/status");
    state.configured = Boolean(status.configured);
    state.plan = status.plan || "unconfigured";
    renderStatus();
    if (state.configured) {
      const shared = sharedToken();
      const tasks = [loadStudy()];
      if (shared) {
        els.query.value = shared;
        tasks.push(search(shared));
      } else {
        tasks.push(showLiveFeed("trending"));
      }
      await Promise.all(tasks);
    } else if (sharedToken()) {
      showMessage("A shared mint is in the link. Live search needs a CoinGecko key, so the example stays on screen.", "error");
    }
  } catch (error) {
    showMessage(error.message || "Live status could not be checked. The illustrative sample stays on screen.", "error");
  }
}

document.addEventListener("click", (event) => {
  const feed = event.target.closest("[data-feed]");
  if (feed) { showLiveFeed(feed.dataset.feed); return; }
  const filter = event.target.closest("[data-filter]");
  if (filter) { state.filter = filter.dataset.filter; state.page = 1; renderTable(); return; }
  const sort = event.target.closest("[data-sort]");
  if (sort) {
    if (state.sortKey === sort.dataset.sort) state.sortDir = state.sortDir === "ascending" ? "descending" : "ascending";
    else {
      state.sortKey = sort.dataset.sort;
      state.sortDir = sort.dataset.sort === "name" ? "ascending" : "descending";
    }
    renderTable();
    return;
  }
  const poolButton = event.target.closest("[data-pool]");
  if (poolButton) { selectPool(Number(poolButton.dataset.pool)); document.getElementById("finding").scrollIntoView({ behavior: "smooth", block: "start" }); return; }
  const watch = event.target.closest("[data-watch]");
  if (watch) {
    const key = watch.dataset.watch;
    watchlist = watchlist.includes(key) ? watchlist.filter((item) => item !== key) : [...watchlist, key];
    writeList(WATCH_KEY, watchlist);
    renderTable();
    return;
  }
  const recentButton = event.target.closest("[data-recent]");
  if (recentButton) { els.query.value = recentButton.dataset.recent; search(recentButton.dataset.recent); return; }
  const mint = event.target.closest("[data-mint]");
  if (mint) { els.query.value = mint.dataset.mint; search(mint.dataset.mint); document.getElementById("finding").scrollIntoView(); return; }
  if (event.target.id === "export-card") exportCard();
  if (event.target.id === "share-x") shareToX();
  if (event.target.id === "copy-link") copyText(shareUrl(), "Research link copied.");
  if (event.target.id === "copy-blink") copyText(blinkUrl(), "Blink link copied. It opens the same brief and does not move funds.");
  if (event.target.id === "download-csv") downloadCsv();
  if (event.target.id === "retry-study") loadStudy();
  const range = event.target.closest("[data-chart-range]");
  if (range) { state.chartDays = Number(range.dataset.chartRange); renderChart(); }
  const view = event.target.closest("[data-chart-view]");
  if (view) { state.chartView = view.dataset.chartView; renderChart(); }
});

els.searchForm.addEventListener("submit", (event) => { event.preventDefault(); search(els.query.value); });
els.sampleButton.addEventListener("click", loadExample);
els.pagePrev.addEventListener("click", () => { state.page -= 1; renderTable(); });
els.pageNext.addEventListener("click", () => { state.page += 1; renderTable(); });
els.dexFilter.addEventListener("change", () => { state.page = 1; renderTable(); });
els.themeToggle.addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
els.menuButton.addEventListener("click", () => {
  const open = els.mobileNav.hidden;
  els.mobileNav.hidden = !open;
  els.menuButton.setAttribute("aria-expanded", String(open));
  els.menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
});
els.mobileNav.addEventListener("click", () => {
  els.mobileNav.hidden = true;
  els.menuButton.setAttribute("aria-expanded", "false");
});
els.connectWallet.addEventListener("click", connectAndRead);
els.walletForm.addEventListener("submit", (event) => { event.preventDefault(); researchWallet(els.walletAddress.value); });
$("#wallet-jump").addEventListener("click", () => document.getElementById("wallet").scrollIntoView({ behavior: "smooth" }));
document.addEventListener("keydown", (event) => {
  const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName));
  if (event.key === "/" && !typing) { event.preventDefault(); els.query.focus(); }
});
document.addEventListener("error", (event) => {
  if (event.target instanceof HTMLImageElement && event.target.classList.contains("token-image")) event.target.remove();
}, true);

boot();
