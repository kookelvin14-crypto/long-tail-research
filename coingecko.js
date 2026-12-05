"use strict";

// Server-side CoinGecko onchain (GeckoTerminal) client.
// The API key is read from the environment on each request and is never copied
// into a response body. Demo and Pro use different hosts and header names:
//   demo -> https://api.coingecko.com/api/v3/onchain  (x-cg-demo-api-key)
//   pro  -> https://pro-api.coingecko.com/api/v3/onchain (x-cg-pro-api-key)

const { COHORTS, LIQUID_RESERVE_USD, ACTIVE_VOLUME_USD, STUDY_NOTE, FALLBACK_NOTE, summarizePools, ageHours, bucketByAge } = require("./lib/survival");

const NETWORK = "solana";
const LIST_TTL_MS = 60 * 1000;
const LIST_STALE_MS = 5 * 60 * 1000;
const OHLCV_TTL_MS = 3 * 60 * 1000;
const OHLCV_STALE_MS = 15 * 60 * 1000;
const TOKEN_TTL_MS = 3 * 60 * 1000;
const TOKEN_STALE_MS = 10 * 60 * 1000;
const HOLDER_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 250;
const MAX_UPSTREAM = 2;

const QUOTE_ASSETS = new Set(["sol", "wsol", "usdc", "usdt", "usd1", "usds", "uxd"]);
const DISTRIBUTION_BUCKETS = [
  ["top_10", "Top 10 addresses"],
  ["11_20", "Ranks 11–20"],
  ["21_40", "Ranks 21–40"],
  ["rest", "Remaining addresses"]
];

const DEMO_BASE = "https://api.coingecko.com/api/v3/onchain";
const PRO_BASE = "https://pro-api.coingecko.com/api/v3/onchain";

class ApiError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function getConfig(env = process.env) {
  const apiKey = typeof env.COINGECKO_API_KEY === "string" ? env.COINGECKO_API_KEY.trim() : "";
  const configured = apiKey.length >= 8 && apiKey.length <= 512;
  const requested = String(env.COINGECKO_API_PLAN || "demo").trim().toLowerCase();
  const proHost = requested === "pro" || requested === "analyst" || requested === "lite";
  const plan = proHost ? "pro" : "demo";
  return {
    configured,
    plan: configured ? plan : "none",
    apiKey: configured ? apiKey : "",
    baseUrl: proHost ? PRO_BASE : DEMO_BASE,
    headerName: proHost ? "x-cg-pro-api-key" : "x-cg-demo-api-key",
    holders: configured ? (proHost ? "addresses" : "distribution") : "sample",
    poweredBy: "Powered by CoinGecko"
  };
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function safeHttps(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const trimmed = value.trim();
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" ? trimmed : "";
  } catch {
    return "";
  }
}

function requireConfigured(config) {
  if (!config.configured) {
    throw new ApiError(
      503,
      "not_configured",
      "Live CoinGecko data is not configured on the server. Showing illustrative sample data."
    );
  }
}

function requireSolanaAddress(value, label) {
  const address = typeof value === "string" ? value.trim() : "";
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,64}$/.test(address)) {
    throw new ApiError(400, "bad_request", `Enter a valid ${label}.`);
  }
  return address;
}

function requireQuery(value) {
  const query = typeof value === "string" ? value.trim() : "";
  if (!query || query.length > 120 || /[\u0000-\u001f]/.test(query)) {
    throw new ApiError(400, "bad_request", "Enter a token name, symbol, or mint address.");
  }
  return query;
}

function clampLimit(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 30;
  return Math.max(1, Math.min(30, Math.floor(parsed)));
}

function publicUpstreamMessage(status) {
  if (status === 429) return "CoinGecko rate limit reached. Wait a minute and try again.";
  if (status === 401 || status === 403) return "CoinGecko rejected this request. Check the server API key and plan.";
  if (status >= 500) return "CoinGecko is temporarily unavailable.";
  return "CoinGecko could not complete this request.";
}

function isStaleEligible(error) {
  return error instanceof ApiError && (error.statusCode === 429 || error.statusCode >= 500);
}

function createLimiter(max) {
  let active = 0;
  const queue = [];
  return function limit(task) {
    return new Promise((resolve, reject) => {
      const run = () => {
        active += 1;
        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            active -= 1;
            const next = queue.shift();
            if (next) next();
          });
      };
      if (active < max) run();
      else queue.push(run);
    });
  };
}

function withQuery(path, params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

function includedMap(payload) {
  return new Map((Array.isArray(payload?.included) ? payload.included : []).map((item) => [item.id, item]));
}

function tokenFromIncluded(included, relationship) {
  const id = relationship?.data?.id || "";
  const attributes = included.get(id)?.attributes || {};
  return {
    id,
    address: attributes.address || String(id).split("_").slice(1).join("_"),
    name: attributes.name || "",
    symbol: attributes.symbol || "",
    imageUrl: safeHttps(attributes.image_url)
  };
}

function scoreToken(token, needle) {
  if (!needle) return 0;
  const fields = [token.address, token.name, token.symbol].map((field) => String(field || "").toLowerCase());
  if (fields.some((field) => field === needle)) return 3;
  if (fields.some((field) => field.includes(needle))) return 1;
  return 0;
}

function pickDisplayedToken(base, quote, query) {
  const needle = String(query || "").trim().toLowerCase();
  if (needle) {
    const baseScore = scoreToken(base, needle);
    const quoteScore = scoreToken(quote, needle);
    if (quoteScore > baseScore) return { ...quote, side: "quote" };
    if (baseScore > 0 || quoteScore === 0) return { ...base, side: "base" };
  }
  const baseIsQuote = QUOTE_ASSETS.has(String(base.symbol || "").toLowerCase());
  const quoteIsQuote = QUOTE_ASSETS.has(String(quote.symbol || "").toLowerCase());
  if (baseIsQuote && !quoteIsQuote) return { ...quote, side: "quote" };
  return { ...base, side: "base" };
}

function windowCounts(source) {
  return {
    buys: numberOrNull(source?.buys),
    sells: numberOrNull(source?.sells),
    buyers: numberOrNull(source?.buyers),
    sellers: numberOrNull(source?.sellers)
  };
}

function humanizeDex(dexId) {
  return String(dexId || "DEX").replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function normalizePoolList(payload, flags = {}, query = "") {
  const included = includedMap(payload);
  return (Array.isArray(payload?.data) ? payload.data : []).map((pool) => {
    const attributes = pool?.attributes || {};
    const base = tokenFromIncluded(included, pool?.relationships?.base_token);
    const quote = tokenFromIncluded(included, pool?.relationships?.quote_token);
    const chosen = pickDisplayedToken(base, quote, query);
    const dexId = pool?.relationships?.dex?.data?.id || "";
    const dexName = included.get(dexId)?.attributes?.name || humanizeDex(dexId);
    const poolAddress = typeof attributes.address === "string" ? attributes.address : "";
    if (!poolAddress) return null;
    const price = chosen.side === "quote" ? attributes.quote_token_price_usd : attributes.base_token_price_usd;
    const changes = attributes.price_change_percentage || {};
    const volume = attributes.volume_usd || {};
    const transactions = attributes.transactions || {};
    return {
      id: pool.id || `${NETWORK}_${poolAddress}`,
      tokenName: chosen.name || "Unknown token",
      symbol: chosen.symbol || "—",
      imageUrl: chosen.imageUrl || "",
      tokenAddress: chosen.address || "",
      tokenSide: chosen.side,
      poolAddress,
      poolName: attributes.name || "Pool name unavailable",
      dexName,
      dexId,
      price: numberOrNull(price),
      priceChange: {
        h1: numberOrNull(changes.h1),
        h6: numberOrNull(changes.h6),
        h24: numberOrNull(changes.h24)
      },
      volume: {
        h1: numberOrNull(volume.h1),
        h6: numberOrNull(volume.h6),
        h24: numberOrNull(volume.h24)
      },
      reserve: numberOrNull(attributes.reserve_in_usd),
      transactions: {
        h1: windowCounts(transactions.h1),
        h6: windowCounts(transactions.h6),
        h24: windowCounts(transactions.h24)
      },
      createdAt: typeof attributes.pool_created_at === "string" ? attributes.pool_created_at : null,
      marketCap: numberOrNull(attributes.market_cap_usd),
      fdv: numberOrNull(attributes.fdv_usd),
      listedAsTrending: Boolean(flags.listedAsTrending),
      listedAsTop: Boolean(flags.listedAsTop),
      listedAsNew: Boolean(flags.listedAsNew),
      history: [],
      holders: []
    };
  }).filter(Boolean);
}

function mergePools(groups) {
  const byAddress = new Map();
  const order = [];
  groups.forEach((group) => {
    group.forEach((pool) => {
      const existing = byAddress.get(pool.poolAddress);
      if (!existing) {
        byAddress.set(pool.poolAddress, { ...pool });
        order.push(pool.poolAddress);
        return;
      }
      existing.listedAsTrending = existing.listedAsTrending || pool.listedAsTrending;
      existing.listedAsTop = existing.listedAsTop || pool.listedAsTop;
      existing.listedAsNew = existing.listedAsNew || pool.listedAsNew;
    });
  });
  return order.map((address) => byAddress.get(address));
}

function normalizeOhlcv(payload) {
  const list = payload?.data?.attributes?.ohlcv_list;
  if (!Array.isArray(list)) return [];
  return list.map((row) => {
    if (!Array.isArray(row)) return null;
    const candle = {
      timestamp: numberOrNull(row[0]),
      open: numberOrNull(row[1]),
      high: numberOrNull(row[2]),
      low: numberOrNull(row[3]),
      close: numberOrNull(row[4]),
      volume: numberOrNull(row[5])
    };
    if (candle.timestamp === null || candle.close === null) return null;
    return candle;
  }).filter(Boolean).sort((left, right) => left.timestamp - right.timestamp);
}

function normalizeTokenInfo(payload) {
  const attributes = payload?.data?.attributes || {};
  const distribution = attributes.holders?.distribution_percentage || {};
  const buckets = DISTRIBUTION_BUCKETS.map(([key, label]) => {
    const percentage = numberOrNull(distribution[key]);
    if (percentage === null) return null;
    return { kind: "bucket", key, label, address: "", percentage };
  }).filter(Boolean);
  const websites = Array.isArray(attributes.websites)
    ? attributes.websites.map((value) => safeHttps(value)).filter(Boolean).slice(0, 3)
    : [];
  const description = attributes.is_nsfw === true || typeof attributes.description !== "string"
    ? ""
    : attributes.description.replace(/\s+/g, " ").trim().slice(0, 600);
  return {
    address: attributes.address || "",
    name: attributes.name || "",
    symbol: attributes.symbol || "",
    imageUrl: safeHttps(attributes.image_url) || safeHttps(attributes.image?.large) || "",
    description,
    websites,
    holderCount: numberOrNull(attributes.holders?.count),
    holdersUpdatedAt: typeof attributes.holders?.last_updated === "string" ? attributes.holders.last_updated : null,
    buckets,
    gtScore: numberOrNull(attributes.gt_score),
    mintAuthority: authorityState(attributes.mint_authority),
    freezeAuthority: authorityState(attributes.freeze_authority),
    coinId: typeof attributes.coingecko_coin_id === "string" ? attributes.coingecko_coin_id : "",
    top10Share: numberOrNull(distribution.top_10)
  };
}

function authorityState(value) {
  if (value === null || value === undefined || value === "") return "unknown";
  const text = String(value).trim().toLowerCase();
  if (text === "no" || text === "none" || text === "null" || text === "disabled" || text === "renounced") return "not set";
  return "set";
}

function normalizeAddressHolders(payload) {
  const rows = payload?.data?.attributes?.holders;
  if (!Array.isArray(rows)) return [];
  return rows.slice(0, 10).map((holder) => {
    const percentage = numberOrNull(holder?.percentage);
    if (percentage === null) return null;
    const rank = numberOrNull(holder?.rank);
    return {
      kind: "address",
      rank,
      label: typeof holder?.label === "string" && holder.label.trim() ? holder.label.trim() : `Rank ${rank || ""}`.trim(),
      address: typeof holder?.address === "string" ? holder.address : "",
      percentage
    };
  }).filter(Boolean);
}

function unavailableHolderMessage() {
  return "Holder concentration is not available for this token. Wallet-level holder lists require an Analyst plan or above, so this panel is left empty instead of filled with sample figures.";
}

function distributionHolderMessage() {
  return "Supply distribution from CoinGecko token info. Individual wallets are not included on this plan.";
}

function createApi(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const clock = options.now || (() => Date.now());
  const cache = new Map();
  const inflight = new Map();
  const limit = createLimiter(MAX_UPSTREAM);

  function pruneCache() {
    if (cache.size <= MAX_CACHE_ENTRIES) return;
    const oldest = [...cache.entries()].sort((left, right) => left[1].storedAt - right[1].storedAt);
    oldest.slice(0, cache.size - MAX_CACHE_ENTRIES).forEach(([key]) => cache.delete(key));
  }

  async function cached(key, ttlMs, staleMs, loader) {
    const current = clock();
    const hit = cache.get(key);
    if (hit && hit.expires > current) return { value: hit.value, cached: true, stale: false };
    if (inflight.has(key)) return inflight.get(key);

    const pending = (async () => {
      try {
        const value = await limit(loader);
        const stamped = clock();
        cache.set(key, { value, expires: stamped + ttlMs, staleUntil: stamped + ttlMs + staleMs, storedAt: stamped });
        pruneCache();
        return { value, cached: false, stale: false };
      } catch (error) {
        const stored = cache.get(key);
        if (stored && stored.staleUntil > clock() && isStaleEligible(error)) {
          return { value: stored.value, cached: true, stale: true, warning: error.message };
        }
        throw error;
      } finally {
        inflight.delete(key);
      }
    })();

    inflight.set(key, pending);
    return pending;
  }

  async function upstream(config, path) {
    let response;
    try {
      response = await fetchImpl(`${config.baseUrl}${path}`, {
        headers: {
          accept: "application/json",
          [config.headerName]: config.apiKey
        },
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      throw new ApiError(502, "upstream", "CoinGecko could not be reached.");
    }

    const raw = await response.text();
    let payload = {};
    if (raw) {
      try {
        payload = JSON.parse(raw);
      } catch {
        payload = {};
      }
    }
    if (!response.ok) {
      throw new ApiError(response.status, response.status === 429 ? "rate_limited" : response.status === 401 || response.status === 403 ? "unauthorized" : "upstream", publicUpstreamMessage(response.status));
    }
    return payload;
  }

  function statusBody() {
    const config = getConfig(env);
    return {
      status: 200,
      body: {
        configured: config.configured,
        plan: config.plan,
        network: NETWORK,
        holders: config.holders,
        attribution: "Live data from CoinGecko",
        poweredBy: "Powered by CoinGecko"
      }
    };
  }

  async function loadPoolGroup(config, kind) {
    const include = "base_token,quote_token,dex";
    const paths = {
      trending: withQuery(`/networks/${NETWORK}/trending_pools`, { include, page: 1, duration: "24h" }),
      top: withQuery(`/networks/${NETWORK}/pools`, { include, page: 1, sort: "h24_volume_usd_desc" }),
      fresh: withQuery(`/networks/${NETWORK}/new_pools`, { include, page: 1 })
    };
    const flags = {
      trending: { listedAsTrending: true },
      top: { listedAsTop: true },
      fresh: { listedAsNew: true }
    };
    try {
      const result = await cached(`pools:${kind}`, LIST_TTL_MS, LIST_STALE_MS, () => upstream(config, paths[kind]));
      return {
        pools: normalizePoolList(result.value, flags[kind]).map((pool) => ({
          ...pool,
          sourceEndpoint: {
            trending: "GET /onchain/networks/solana/trending_pools",
            top: "GET /onchain/networks/solana/pools",
            fresh: "GET /onchain/networks/solana/new_pools"
          }[kind]
        })),
        cached: result.cached,
        stale: Boolean(result.stale),
        warning: result.warning || "",
        error: null
      };
    } catch (error) {
      return { pools: [], cached: false, stale: false, warning: "", error };
    }
  }

  async function markets() {
    const config = getConfig(env);
    requireConfigured(config);
    const groups = await Promise.all([
      loadPoolGroup(config, "trending"),
      loadPoolGroup(config, "top"),
      loadPoolGroup(config, "fresh")
    ]);
    const successes = groups.filter((group) => !group.error);
    if (!successes.length) throw groups[0].error;
    const warnings = [];
    if (groups[0].error) warnings.push("Trending pools could not be refreshed.");
    if (groups[1].error) warnings.push("Top pools could not be refreshed.");
    if (groups[2].error) warnings.push("New pools could not be refreshed.");
    groups.forEach((group) => {
      if (group.stale && group.warning) warnings.push(group.warning);
    });
    return {
      status: 200,
      body: {
        source: "coingecko",
        sample: false,
        plan: config.plan,
        network: NETWORK,
        updatedAt: new Date(clock()).toISOString(),
        cached: groups.every((group) => group.cached || group.error),
        stale: groups.some((group) => group.stale),
        partial: groups.some((group) => group.error),
        warning: warnings.filter(Boolean).join(" "),
        holders: config.holders,
        attribution: "Live data from CoinGecko",
        pools: mergePools(successes.map((group) => group.pools))
      }
    };
  }

  async function search(input) {
    const config = getConfig(env);
    requireConfigured(config);
    const query = requireQuery(input.query);
    const path = withQuery("/search/pools", {
      query,
      network: NETWORK,
      include: "base_token,quote_token,dex",
      page: 1
    });
    const result = await cached(`search:${query.toLowerCase()}`, LIST_TTL_MS, LIST_STALE_MS, () => upstream(config, path));
    return {
      status: 200,
      body: {
        source: "coingecko",
        sample: false,
        plan: config.plan,
        network: NETWORK,
        query,
        updatedAt: new Date(clock()).toISOString(),
        cached: result.cached,
        stale: Boolean(result.stale),
        warning: result.warning || "",
        attribution: "Live data from CoinGecko",
        pools: normalizePoolList(result.value, {}, query).map((pool) => ({
          ...pool,
          sourceEndpoint: "GET /onchain/search/pools"
        }))
      }
    };
  }

  async function ohlcv(input) {
    const config = getConfig(env);
    requireConfigured(config);
    const poolAddress = requireSolanaAddress(input.poolAddress, "pool address");
    const tokenAddress = typeof input.tokenAddress === "string" && input.tokenAddress.trim()
      ? requireSolanaAddress(input.tokenAddress, "token address")
      : "";
    const limit = clampLimit(input.limit);
    const path = withQuery(`/networks/${NETWORK}/pools/${encodeURIComponent(poolAddress)}/ohlcv/day`, {
      aggregate: 1,
      limit,
      currency: "usd",
      token: tokenAddress || undefined
    });
    const result = await cached(`ohlcv:${poolAddress}:${tokenAddress}:${limit}`, OHLCV_TTL_MS, OHLCV_STALE_MS, async () => {
      try {
        return await upstream(config, path);
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 404) {
          return { data: { attributes: { ohlcv_list: [] } } };
        }
        throw error;
      }
    });
    return {
      status: 200,
      body: {
        source: "coingecko",
        poolAddress,
        limit,
        cached: result.cached,
        stale: Boolean(result.stale),
        warning: result.warning || "",
        attribution: "Live data from CoinGecko",
        rows: normalizeOhlcv(result.value)
      }
    };
  }

  function holderPayload(token, mode, holders, message, extra = {}) {
    return {
      available: holders.length > 0,
      mode,
      holderCount: token.holderCount,
      holdersUpdatedAt: token.holdersUpdatedAt,
      message,
      holders,
      ...extra
    };
  }

  async function token(input) {
    const config = getConfig(env);
    requireConfigured(config);
    const tokenAddress = requireSolanaAddress(input.tokenAddress, "token address");
    const infoPath = `/networks/${NETWORK}/tokens/${encodeURIComponent(tokenAddress)}/info`;
    const infoResult = await cached(`token-info:${tokenAddress}`, TOKEN_TTL_MS, TOKEN_STALE_MS, async () => {
      try {
        return await upstream(config, infoPath);
      } catch (error) {
        if (error instanceof ApiError && error.statusCode === 404) return { data: { attributes: {} } };
        throw error;
      }
    });
    const info = normalizeTokenInfo(infoResult.value);
    let holders = info.buckets.length
      ? holderPayload(info, "distribution", info.buckets, distributionHolderMessage())
      : holderPayload(info, "unavailable", [], unavailableHolderMessage());

    if (config.plan === "pro") {
      const holderPath = withQuery(`/networks/${NETWORK}/tokens/${encodeURIComponent(tokenAddress)}/top_holders`, { holders: 10 });
      try {
        const topResult = await cached(`top-holders:${tokenAddress}`, HOLDER_TTL_MS, TOKEN_STALE_MS, () => upstream(config, holderPath));
        const rows = normalizeAddressHolders(topResult.value);
        if (rows.length) {
          const updated = topResult.value?.data?.attributes?.last_updated_at;
          holders = holderPayload(info, "addresses", rows, "", {
            holdersUpdatedAt: typeof updated === "string" ? updated : info.holdersUpdatedAt,
            cached: topResult.cached,
            stale: Boolean(topResult.stale)
          });
        }
      } catch (error) {
        const temporary = error instanceof ApiError && (error.statusCode === 429 || error.statusCode >= 500);
        if (holders.available) {
          holders.message = temporary
            ? "Wallet-level holders could not be refreshed. Showing the supply distribution instead."
            : "Wallet-level holder lists are not available for this key. Showing the supply distribution instead.";
          holders.stale = temporary || holders.stale;
        } else if (temporary) {
          throw error;
        } else {
          holders = holderPayload(info, "unavailable", [], unavailableHolderMessage());
        }
      }
    }

    return {
      status: 200,
      body: {
        source: "coingecko",
        plan: config.plan,
        address: info.address || tokenAddress,
        name: info.name,
        symbol: info.symbol,
        imageUrl: info.imageUrl,
        description: info.description,
        websites: info.websites,
        holderCount: holders.holderCount,
        holdersUpdatedAt: holders.holdersUpdatedAt,
        holderMode: holders.mode,
        holderMessage: holders.message,
        holders: holders.holders,
        gtScore: info.gtScore,
        mintAuthority: info.mintAuthority,
        freezeAuthority: info.freezeAuthority,
        coinId: info.coinId,
        top10Share: info.top10Share,
        cached: infoResult.cached,
        stale: Boolean(infoResult.stale || holders.stale),
        attribution: "Live data from CoinGecko"
      }
    };
  }

  function apiRoot(config) {
    return config.baseUrl.replace(/\/onchain$/, "");
  }

  async function tokenMarket(tokenAddress) {
    const config = getConfig(env);
    requireConfigured(config);
    const address = requireSolanaAddress(tokenAddress, "token address");
    const result = await cached(`token-market:${address}`, TOKEN_TTL_MS, TOKEN_STALE_MS, () => upstream(config, `/networks/${NETWORK}/tokens/${encodeURIComponent(address)}`));
    const attributes = result.value?.data?.attributes || {};
    return {
      symbol: attributes.symbol || "",
      name: attributes.name || "",
      price: numberOrNull(attributes.price_usd),
      imageUrl: safeHttps(attributes.image_url)
    };
  }

  async function insights(input) {
    const config = getConfig(env);
    requireConfigured(config);
    const coinId = typeof input.coinId === "string" ? input.coinId.trim() : "";
    if (!coinId || coinId.length > 80 || !/^[a-z0-9-]+$/.test(coinId)) {
      throw new ApiError(400, "bad_request", "Enter a CoinGecko coin id.");
    }
    const path = withQuery("/insights", { coin_id: coinId, per_page: 3 });
    try {
      const result = await cached(`insights:${coinId}`, LIST_TTL_MS, LIST_STALE_MS, () => upstream({ ...config, baseUrl: apiRoot(config) }, path));
      const list = Array.isArray(result.value) ? result.value : [];
      const rows = list.slice(0, 3).map((item) => ({
        title: item.title || "",
        description: item.description || "",
        postedAt: item.posted_at || "",
        coinIds: Array.isArray(item.related_coin_ids) ? item.related_coin_ids : [],
        label: "CoinGecko AI insight",
        sample: false
      })).filter((item) => item.title || item.description);
      return {
        status: 200,
        body: {
          sample: false,
          sourceEndpoint: "GET /insights",
          insightsStatus: rows.length ? "ready" : "empty",
          insights: rows,
          attribution: "Live data from CoinGecko"
        }
      };
    } catch (error) {
      const denied = error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403 || error.statusCode === 404);
      if (!denied) throw error;
      return {
        status: 200,
        body: {
          sample: false,
          sourceEndpoint: "GET /insights",
          insightsStatus: "unavailable",
          insights: [],
          message: error.message,
          attribution: "Live data from CoinGecko"
        }
      };
    }
  }

  function cohortWindow(pool, cohort, now) {
    const hours = ageHours(pool.createdAt, now);
    return hours === null || (hours >= cohort.minHour && hours < cohort.maxHour);
  }

  async function study() {
    const config = getConfig(env);
    requireConfigured(config);
    const now = clock();
    try {
      const pages = [];
      for (const cohort of COHORTS) {
        const path = withQuery("/pools/megafilter", {
          networks: NETWORK,
          include: "base_token,quote_token,dex",
          page: 1,
          sort: "pool_created_at_desc",
          pool_created_hour_min: cohort.minHour || undefined,
          pool_created_hour_max: cohort.maxHour
        });
        const result = await cached(`study:${cohort.id}`, LIST_TTL_MS, LIST_STALE_MS, () => upstream(config, path));
        const matched = normalizePoolList(result.value, {}, "").filter((pool) => cohortWindow(pool, cohort, now));
        pages.push(...matched.map((pool) => ({ ...pool, cohortId: cohort.id, sourceEndpoint: "GET /onchain/pools/megafilter" })));
      }
      return {
        status: 200,
        body: {
          sample: false,
          source: "megafilter",
          sourceEndpoint: "GET /onchain/pools/megafilter",
          thresholds: { liquidReserveUsd: LIQUID_RESERVE_USD, activeVolumeUsd: ACTIVE_VOLUME_USD },
          note: STUDY_NOTE,
          cohorts: COHORTS.map((cohort) => ({
            ...cohort,
            ...summarizePools(pages.filter((pool) => pool.cohortId === cohort.id))
          })),
          fetchedAt: new Date(now).toISOString(),
          attribution: "Live data from CoinGecko"
        }
      };
    } catch (error) {
      const denied = error instanceof ApiError && (error.statusCode === 401 || error.statusCode === 403 || error.statusCode === 404);
      if (!denied) throw error;
      const fresh = await cached("study:new-pools", LIST_TTL_MS, LIST_STALE_MS, () => upstream(config, withQuery(`/networks/${NETWORK}/new_pools`, { include: "base_token,quote_token,dex", page: 1 })));
      const pools = normalizePoolList(fresh.value, { listedAsNew: true }, "").map((pool) => ({
        ...pool,
        sourceEndpoint: "GET /onchain/networks/solana/new_pools"
      }));
      return {
        status: 200,
        body: {
          sample: false,
          source: "new_pools",
          sourceEndpoint: "GET /onchain/networks/solana/new_pools",
          limited: true,
          thresholds: { liquidReserveUsd: LIQUID_RESERVE_USD, activeVolumeUsd: ACTIVE_VOLUME_USD },
          note: `${FALLBACK_NOTE} ${error.message || ""}`.trim(),
          cohorts: bucketByAge(pools, now),
          fetchedAt: new Date(now).toISOString(),
          attribution: "Live data from CoinGecko"
        }
      };
    }
  }

  async function handle(method, pathname, query = {}, body = {}) {
    const input = { ...query, ...body };
    try {
      if (pathname === "/api/status" && method === "GET") return statusBody();
      if (pathname === "/api/markets" && (method === "GET" || method === "POST")) return await markets();
      if (pathname === "/api/search" && (method === "GET" || method === "POST")) return await search(input);
      if (pathname === "/api/ohlcv" && (method === "GET" || method === "POST")) return await ohlcv(input);
      if ((pathname === "/api/token" || pathname === "/api/holders" || pathname === "/api/token-logo" || pathname === "/api/token-info") && (method === "GET" || method === "POST")) {
        return await token(input);
      }
      if (pathname === "/api/insights" && (method === "GET" || method === "POST")) return await insights(input);
      if (pathname === "/api/study" && (method === "GET" || method === "POST")) {
        if (!getConfig(env).configured) {
          return { status: 200, body: require("./lib/sample").sampleStudy(clock()) };
        }
        return await study();
      }
      if (pathname.startsWith("/api/")) throw new ApiError(404, "not_found", "API route not found.");
      throw new ApiError(404, "not_found", "Not found.");
    } catch (error) {
      const status = error instanceof ApiError ? error.statusCode : 500;
      const code = error instanceof ApiError ? error.code : "upstream";
      const message = error instanceof ApiError ? error.message : "The request could not be completed.";
      return { status, body: { code, message } };
    }
  }

  return {
    handle,
    tokenMarket,
    clearCache() {
      cache.clear();
      inflight.clear();
    },
    getConfig: () => getConfig(env)
  };
}

module.exports = {
  createApi,
  getConfig,
  normalizePoolList,
  normalizeOhlcv,
  normalizeTokenInfo,
  normalizeAddressHolders,
  ApiError
};
