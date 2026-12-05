const { ENDPOINTS } = require("./lib/pools");
const { COHORTS } = require("./lib/survival");

const INCLUDE = "base_token,quote_token,dex";

function readConfig(env = process.env) {
  const key = typeof env.COINGECKO_API_KEY === "string" ? env.COINGECKO_API_KEY.trim() : "";
  const configured = key.length >= 8 && key.length <= 512;
  const planRaw = String(env.COINGECKO_API_PLAN || "pro").trim().toLowerCase() || "pro";
  const demo = planRaw === "demo";
  return {
    configured,
    plan: configured ? (demo ? "demo" : planRaw) : "unconfigured",
    base: demo ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3",
    headerName: demo ? "x-cg-demo-api-key" : "x-cg-pro-api-key",
    key: configured ? key : ""
  };
}

function poolsUrl(base, kind, query) {
  if (kind === "search") {
    const url = new URL(`${base}/onchain/search/pools`);
    url.searchParams.set("query", query);
    url.searchParams.set("network", "solana");
    url.searchParams.set("include", INCLUDE);
    url.searchParams.set("page", "1");
    return url;
  }
  const paths = {
    trending: "/onchain/networks/solana/trending_pools",
    new: "/onchain/networks/solana/new_pools",
    top: "/onchain/networks/solana/pools"
  };
  const url = new URL(`${base}${paths[kind]}`);
  url.searchParams.set("include", INCLUDE);
  url.searchParams.set("page", "1");
  return url;
}

function megafilterUrl(base, cohort) {
  const url = new URL(`${base}/onchain/pools/megafilter`);
  url.searchParams.set("networks", "solana");
  url.searchParams.set("include", INCLUDE);
  url.searchParams.set("page", "1");
  url.searchParams.set("sort", "pool_created_at_desc");
  if (cohort.minHour) url.searchParams.set("pool_created_hour_min", String(cohort.minHour));
  if (cohort.maxHour) url.searchParams.set("pool_created_hour_max", String(cohort.maxHour));
  return url;
}

function ohlcvUrl(base, poolAddress, tokenAddress) {
  const url = new URL(`${base}/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/day`);
  url.searchParams.set("limit", "30");
  url.searchParams.set("currency", "usd");
  if (tokenAddress) url.searchParams.set("token", tokenAddress);
  return url;
}

function holdersUrl(base, tokenAddress) {
  const url = new URL(`${base}/onchain/networks/solana/tokens/${encodeURIComponent(tokenAddress)}/top_holders`);
  url.searchParams.set("holders", "10");
  return url;
}

function tokenUrl(base, tokenAddress) {
  return new URL(`${base}/onchain/networks/solana/tokens/${encodeURIComponent(tokenAddress)}`);
}

function tokenInfoUrl(base, tokenAddress) {
  return new URL(`${base}/onchain/networks/solana/tokens/${encodeURIComponent(tokenAddress)}/info`);
}

function insightsUrl(base, coinId) {
  const url = new URL(`${base}/insights`);
  url.searchParams.set("coin_id", coinId);
  url.searchParams.set("per_page", "3");
  return url;
}

function upstreamMessage(payload, fallback) {
  const message = payload?.status?.error_message || payload?.error || payload?.message;
  return typeof message === "string" && message.trim() ? message : fallback;
}

function isPlanLimit(result) {
  if (!result || result.ok) return false;
  if (result.status === 401 || result.status === 403) return true;
  const message = upstreamMessage(result.payload, "").toLowerCase();
  return /analyst|lite plan|not subscribed|megafilter|upgrade your plan|forbidden/.test(message);
}

module.exports = {
  ENDPOINTS,
  COHORTS,
  readConfig,
  poolsUrl,
  megafilterUrl,
  ohlcvUrl,
  holdersUrl,
  tokenUrl,
  tokenInfoUrl,
  insightsUrl,
  upstreamMessage,
  isPlanLimit
};
