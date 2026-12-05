const assert = require("node:assert/strict");
const test = require("node:test");
const { createApi } = require("../coingecko");

const DEMO_KEY = "demo-key-not-a-real-secret";
const PRO_KEY = "pro-key-not-a-real-secret";
const POOL = "7XawhbbxtsRcQA8KTkHT9f9nc6d69UwqCDh6U5EEbEmX";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const SOL = "So11111111111111111111111111111111111111112";
const MEME = "9n4nbM75f5Ui33ZbPYXn59EwSgE8CGsHtAeTH5YFeJ9E";
const WOJAK = "8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function poolRecord({
  poolAddress,
  poolName,
  base,
  quote,
  dex,
  basePrice = "0.000021",
  quotePrice = "140.5",
  h1 = "1.25",
  h24 = "6.5",
  volume = "2864000",
  reserve = "742000",
  buys = 3418,
  sells = 2910,
  buyers = 1253,
  sellers = 876,
  createdAt = "2026-12-01T12:00:00Z"
}) {
  const baseId = `solana_${base.address}`;
  const quoteId = `solana_${quote.address}`;
  return {
    data: {
      id: `solana_${poolAddress}`,
      type: "pool",
      attributes: {
        base_token_price_usd: basePrice,
        base_token_price_native_currency: "0.00000015",
        quote_token_price_usd: quotePrice,
        quote_token_price_native_currency: "1.0",
        address: poolAddress,
        name: poolName,
        pool_created_at: createdAt,
        fdv_usd: "66412125.22",
        market_cap_usd: "66413921.51",
        price_change_percentage: { m5: "-0.355", h1, h6: "-1.1", h24 },
        transactions: {
          m5: { buys: 7, sells: 4, buyers: 7, sellers: 4 },
          h1: { buys: 218, sells: 174, buyers: 153, sellers: 116 },
          h24: { buys, sells, buyers, sellers }
        },
        volume_usd: { m5: "5610.85", h1: "471159.03", h24: volume },
        reserve_in_usd: reserve
      },
      relationships: {
        base_token: { data: { id: baseId, type: "token" } },
        quote_token: { data: { id: quoteId, type: "token" } },
        dex: { data: { id: dex.id, type: "dex" } }
      }
    },
    included: [
      { id: baseId, type: "token", attributes: { address: base.address, name: base.name, symbol: base.symbol, decimals: 6, image_url: base.image || null } },
      { id: quoteId, type: "token", attributes: { address: quote.address, name: quote.name, symbol: quote.symbol, decimals: 9, image_url: quote.image || null } },
      { id: dex.id, type: "dex", attributes: { name: dex.name } }
    ]
  };
}

function listFrom(records) {
  const included = [];
  const seen = new Set();
  records.forEach((record) => {
    record.included.forEach((item) => {
      if (seen.has(item.id)) return;
      seen.add(item.id);
      included.push(item);
    });
  });
  return { data: records.map((record) => record.data), included };
}

const bonkPool = () => poolRecord({
  poolAddress: POOL,
  poolName: "BONK / SOL",
  base: { address: BONK, name: "Bonk", symbol: "BONK", image: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg" },
  quote: { address: SOL, name: "Wrapped SOL", symbol: "SOL", image: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png" },
  dex: { id: "raydium", name: "Raydium" }
});

const invertedPool = () => poolRecord({
  poolAddress: "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2",
  poolName: "SOL / MEME",
  base: { address: SOL, name: "Wrapped SOL", symbol: "SOL" },
  quote: { address: MEME, name: "Meme Coin", symbol: "MEME" },
  dex: { id: "orca", name: "Orca" },
  basePrice: "140.12",
  quotePrice: "0.44"
});

const freshPool = () => poolRecord({
  poolAddress: "3ucNos4NbumPLZNWztqGHNFFgkHeRMBQAVemeeomsUxv",
  poolName: "NEW / SOL",
  base: { address: WOJAK, name: "Wojak", symbol: "WOJAK" },
  quote: { address: SOL, name: "Wrapped SOL", symbol: "SOL" },
  dex: { id: "pumpswap", name: "PumpSwap" },
  createdAt: "2026-12-05T15:00:00Z",
  h24: "40.2",
  volume: "22000"
});

function tokenInfoBody() {
  return {
    data: {
      id: `solana_${BONK}`,
      type: "token",
      attributes: {
        address: BONK,
        name: "Bonk",
        symbol: "BONK",
        decimals: 5,
        image_url: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg",
        image: { large: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg" },
        coingecko_coin_id: "bonk",
        websites: ["https://bonkcoin.com", "http://insecure.example"],
        description: "Bonk is a Solana meme token.",
        gt_score: 70,
        holders: {
          count: 19901,
          distribution_percentage: { top_10: "32.9547", "11_20": "7.1417", "21_40": "9.5026", rest: "50.401" },
          last_updated: "2026-09-29T03:08:40Z"
        },
        is_nsfw: false
      }
    }
  };
}

function topHoldersBody() {
  return {
    data: {
      id: `solana_${BONK}`,
      type: "top_holder",
      attributes: {
        last_updated_at: "2026-05-28T03:21:51.545Z",
        holders: [
          {
            rank: 1,
            address: "u6PJ8DtQuPFnfmwHbGFULQ4u4EgjDiyYKjVEsynXq2w",
            label: "Wallet 1",
            amount: "310021323.44",
            percentage: "31.0041",
            value: "6157733.22"
          },
          {
            rank: 2,
            address: "28RWPC6XPxSxUVjd27KiNRtcHVxKtd6cjms7eBcxiqdV",
            label: null,
            amount: "87536939.66",
            percentage: "8.7543",
            value: "1738684.02"
          }
        ]
      }
    }
  };
}

function ohlcvBody() {
  return {
    data: {
      id: `solana_${POOL}_day`,
      type: "ohlcv",
      attributes: {
        ohlcv_list: [
          [1700000000, "1.10", "1.20", "0.90", "1.05", "1500"],
          [1699913600, 0.8, 1, 0.7, 0.9, 800]
        ]
      },
      meta: { base: { address: BONK, name: "Bonk", symbol: "BONK" } }
    }
  };
}

function createHarness({ plan = "demo", key = DEMO_KEY, routes } = {}) {
  const calls = [];
  let clock = 1_700_000_000_000;
  const fetchImpl = async (url, options) => {
    const href = String(url);
    calls.push({
      url: href,
      demoKey: options.headers["x-cg-demo-api-key"] || "",
      proKey: options.headers["x-cg-pro-api-key"] || ""
    });
    const rule = routes(href, calls.length);
    if (rule instanceof Error) throw rule;
    return jsonResponse(rule.body, rule.status || 200);
  };
  const api = createApi({
    env: { COINGECKO_API_KEY: key, COINGECKO_API_PLAN: plan },
    fetchImpl,
    now: () => clock
  });
  return {
    api,
    calls,
    advance(ms) { clock += ms; }
  };
}

function demoRoutes(extra = {}) {
  return (href) => {
    if (extra.before) {
      const overridden = extra.before(href);
      if (overridden) return overridden;
    }
    if (href.includes("/trending_pools")) return { body: listFrom([bonkPool()]) };
    if (href.includes("/new_pools")) return { body: listFrom([freshPool()]) };
    if (href.includes("/networks/solana/pools?")) return { body: listFrom([bonkPool(), invertedPool()]) };
    if (href.includes("/search/pools")) return { body: listFrom([bonkPool()]) };
    if (href.includes("/ohlcv/day")) return { body: ohlcvBody() };
    if (href.includes("/top_holders")) return { status: 401, body: { status: { error_message: "Analyst plan required" } } };
    if (href.includes("/tokens/") && href.includes("/info")) return { body: tokenInfoBody() };
    return { status: 404, body: { error: "missing fixture" } };
  };
}

test("status reports illustrative mode when the API key is missing", async () => {
  const api = createApi({ env: {}, fetchImpl: () => { throw new Error("upstream should not be called"); } });
  const missing = await api.handle("GET", "/api/status");
  assert.equal(missing.status, 200);
  assert.equal(missing.body.configured, false);
  assert.equal(missing.body.plan, "none");
  assert.equal(missing.body.holders, "sample");

  const markets = await api.handle("GET", "/api/markets");
  assert.equal(markets.status, 503);
  assert.equal(markets.body.code, "not_configured");
  assert.match(markets.body.message, /illustrative sample/i);
});

test("markets call the documented Solana demo endpoints and hide the key", async () => {
  const harness = createHarness({ routes: demoRoutes() });
  const first = await harness.api.handle("GET", "/api/markets");
  assert.equal(first.status, 200);
  assert.equal(first.body.source, "coingecko");
  assert.equal(first.body.attribution, "Live data from CoinGecko");
  assert.equal(first.body.holders, "distribution");
  assert.equal(first.body.pools.length, 3);

  const bonk = first.body.pools.find((pool) => pool.symbol === "BONK");
  assert.ok(bonk);
  assert.equal(bonk.listedAsTrending, true);
  assert.equal(bonk.listedAsTop, true);
  assert.equal(bonk.price, 0.000021);
  assert.equal(bonk.priceChange.h1, 1.25);
  assert.equal(bonk.priceChange.h24, 6.5);
  assert.equal(bonk.volume.h24, 2864000);
  assert.equal(bonk.reserve, 742000);
  assert.equal(bonk.transactions.h24.buys, 3418);
  assert.equal(bonk.transactions.h24.sells, 2910);
  assert.equal(bonk.transactions.h24.buyers, 1253);
  assert.equal(bonk.dexName, "Raydium");
  assert.equal(bonk.imageUrl.startsWith("https://"), true);
  assert.equal(bonk.tokenAddress, BONK);

  const meme = first.body.pools.find((pool) => pool.symbol === "MEME");
  assert.equal(meme.tokenSide, "quote");
  assert.equal(meme.price, 0.44);

  const fresh = first.body.pools.find((pool) => pool.symbol === "WOJAK");
  assert.equal(fresh.listedAsNew, true);

  const urls = harness.calls.map((call) => call.url);
  assert.ok(urls.some((url) => url.startsWith("https://api.coingecko.com/api/v3/onchain/networks/solana/trending_pools?")));
  assert.ok(urls.some((url) => url.includes("duration=24h") && url.includes("include=base_token")));
  assert.ok(urls.some((url) => url.startsWith("https://api.coingecko.com/api/v3/onchain/networks/solana/pools?")));
  assert.ok(urls.some((url) => url.includes("sort=h24_volume_usd_desc")));
  assert.ok(urls.some((url) => url.startsWith("https://api.coingecko.com/api/v3/onchain/networks/solana/new_pools?")));
  assert.equal(harness.calls.every((call) => call.demoKey === DEMO_KEY && call.proKey === ""), true);
  assert.equal(JSON.stringify(first.body).includes(DEMO_KEY), false);

  const second = await harness.api.handle("GET", "/api/markets");
  assert.equal(second.status, 200);
  assert.equal(second.body.cached, true);
  assert.equal(harness.calls.length, 3);
});

test("a rate limit serves the cached list and a cold 429 is returned as an error", async () => {
  let fail = false;
  const harness = createHarness({
    routes: demoRoutes({
      before(href) {
        if (!fail) return null;
        if (href.includes("/trending_pools") || href.includes("/new_pools") || href.includes("/networks/solana/pools?")) {
          return { status: 429, body: { status: { error_code: 429, error_message: "rate limit" } } };
        }
        return null;
      }
    })
  });

  assert.equal((await harness.api.handle("GET", "/api/markets")).status, 200);
  harness.advance(61_000);
  fail = true;
  const stale = await harness.api.handle("GET", "/api/markets");
  assert.equal(stale.status, 200);
  assert.equal(stale.body.stale, true);
  assert.match(stale.body.warning, /rate limit/i);
  assert.ok(stale.body.pools.length > 0);

  const cold = createHarness({
    routes: () => ({ status: 503, body: { error: "unavailable" } })
  });
  const failed = await cold.api.handle("GET", "/api/markets");
  assert.equal(failed.status, 503);
  assert.equal(failed.body.code, "upstream");
  assert.match(failed.body.message, /temporarily unavailable/i);
  assert.equal(JSON.stringify(failed.body).includes(DEMO_KEY), false);
});

test("one failed pool list still returns the others", async () => {
  const harness = createHarness({
    routes: demoRoutes({
      before(href) {
        if (href.includes("/new_pools")) return { status: 500, body: { error: "boom" } };
        return null;
      }
    })
  });
  const result = await harness.api.handle("GET", "/api/markets");
  assert.equal(result.status, 200);
  assert.equal(result.body.partial, true);
  assert.match(result.body.warning, /New pools/);
  assert.equal(result.body.pools.some((pool) => pool.symbol === "WOJAK"), false);
  assert.equal(result.body.pools.some((pool) => pool.symbol === "BONK"), true);
});

test("search uses the onchain search endpoint and keeps Solana results", async () => {
  const harness = createHarness({ routes: demoRoutes() });
  const result = await harness.api.handle("POST", "/api/search", {}, { query: "bonk" });
  assert.equal(result.status, 200);
  assert.equal(result.body.pools[0].symbol, "BONK");
  const url = new URL(harness.calls[0].url);
  assert.equal(url.origin + url.pathname, "https://api.coingecko.com/api/v3/onchain/search/pools");
  assert.equal(url.searchParams.get("query"), "bonk");
  assert.equal(url.searchParams.get("network"), "solana");
  assert.equal(url.searchParams.get("include"), "base_token,quote_token,dex");
  assert.equal((await harness.api.handle("POST", "/api/search", {}, { query: "  " })).status, 400);
});

test("daily OHLCV rows are normalized from the documented list shape", async () => {
  const harness = createHarness({ routes: demoRoutes() });
  const result = await harness.api.handle("POST", "/api/ohlcv", {}, { poolAddress: POOL, tokenAddress: BONK, limit: 30 });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.rows.map((row) => row.close), [0.9, 1.05]);
  assert.equal(result.body.rows[0].volume, 800);
  assert.equal(result.body.rows[1].timestamp, 1700000000);
  const url = new URL(harness.calls[0].url);
  assert.equal(url.pathname, `/api/v3/onchain/networks/solana/pools/${POOL}/ohlcv/day`);
  assert.equal(url.searchParams.get("aggregate"), "1");
  assert.equal(url.searchParams.get("currency"), "usd");
  assert.equal(url.searchParams.get("limit"), "30");
  assert.equal(url.searchParams.get("token"), BONK);

  harness.advance(1_000);
  const cached = await harness.api.handle("POST", "/api/ohlcv", {}, { poolAddress: POOL, tokenAddress: BONK, limit: 30 });
  assert.equal(cached.body.cached, true);
  assert.equal(harness.calls.length, 1);
});

test("demo token info supplies holder distribution and does not call top holders", async () => {
  const harness = createHarness({ routes: demoRoutes() });
  const result = await harness.api.handle("POST", "/api/token", {}, { tokenAddress: BONK });
  assert.equal(result.status, 200);
  assert.equal(result.body.holderMode, "distribution");
  assert.equal(result.body.holderCount, 19901);
  assert.equal(result.body.description, "Bonk is a Solana meme token.");
  assert.deepEqual(result.body.websites, ["https://bonkcoin.com"]);
  assert.deepEqual(result.body.holders.map((row) => row.key), ["top_10", "11_20", "21_40", "rest"]);
  assert.equal(result.body.holders[0].percentage, 32.9547);
  assert.match(result.body.holderMessage, /Individual wallets are not included/);
  assert.equal(harness.calls.some((call) => call.url.includes("top_holders")), false);
  assert.match(harness.calls[0].url, /\/networks\/solana\/tokens\/.+\/info$/);
});

test("pro plan uses the pro host and wallet-level holders", async () => {
  const harness = createHarness({
    plan: "pro",
    key: PRO_KEY,
    routes(href) {
      if (href.includes("/top_holders")) return { body: topHoldersBody() };
      if (href.includes("/info")) return { body: tokenInfoBody() };
      return { status: 404, body: {} };
    }
  });
  const result = await harness.api.handle("GET", "/api/holders", { tokenAddress: BONK });
  assert.equal(result.status, 200);
  assert.equal(result.body.plan, "pro");
  assert.equal(result.body.holderMode, "addresses");
  assert.equal(result.body.holders[0].label, "Wallet 1");
  assert.equal(result.body.holders[0].percentage, 31.0041);
  assert.equal(result.body.holders[1].label, "Rank 2");
  assert.equal(harness.calls.every((call) => call.url.startsWith("https://pro-api.coingecko.com/api/v3/onchain/")), true);
  assert.equal(harness.calls.every((call) => call.proKey === PRO_KEY && call.demoKey === ""), true);
  assert.equal(JSON.stringify(result.body).includes(PRO_KEY), false);
});

test("pro falls back to the supply distribution when wallet holders are forbidden", async () => {
  const harness = createHarness({
    plan: "pro",
    key: PRO_KEY,
    routes(href) {
      if (href.includes("/top_holders")) return { status: 403, body: { status: { error_message: "nope" } } };
      if (href.includes("/info")) return { body: tokenInfoBody() };
      return { status: 404, body: {} };
    }
  });
  const result = await harness.api.handle("POST", "/api/token", {}, { tokenAddress: BONK });
  assert.equal(result.body.holderMode, "distribution");
  assert.match(result.body.holderMessage, /not available for this key/);
});

test("a rejected pool address never reaches CoinGecko", async () => {
  let called = false;
  const api = createApi({
    env: { COINGECKO_API_KEY: DEMO_KEY },
    fetchImpl: () => { called = true; return jsonResponse({}); }
  });
  const result = await api.handle("POST", "/api/ohlcv", {}, { poolAddress: "../etc/passwd" });
  assert.equal(result.status, 400);
  assert.equal(called, false);
});
