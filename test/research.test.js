const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parsePoolList, parseOhlcv, parseHolders, parseTokenInfo, parseInsights, authorityState } = require("../lib/pools");
const { buildBrief } = require("../lib/brief");
const { summarizePools, bucketByAge, isLaunchVenue, median, LIQUID_RESERVE_USD } = require("../lib/survival");
const { samplePools, sampleStudy } = require("../lib/sample");
const { isSolanaAddress, parseTokenAccounts, mergeHoldings } = require("../lib/solana");
const { buildActionGet, buildActionPost, disabledAction } = require("../lib/actions");
const { readConfig, megafilterUrl, isPlanLimit } = require("../coingecko");

function poolFixture() {
  return {
    data: [
      {
        id: "solana_poolmint",
        type: "pool",
        attributes: {
          address: "PoolAddress1111111111111111111111111111111",
          name: "BONK / SOL",
          pool_created_at: "2024-12-01T12:00:00Z",
          base_token_price_usd: "0.00002134",
          quote_token_price_usd: "150",
          reserve_in_usd: "742000",
          volume_usd: { h1: "100", h24: "2864000" },
          price_change_percentage: { h1: "1.2", h24: "6.4" },
          transactions: { h24: { buys: 30, sells: 20, buyers: 1253, sellers: 876 } },
          market_cap_usd: null,
          fdv_usd: "9000000"
        },
        relationships: {
          base_token: { data: { id: "solana_DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", type: "token" } },
          quote_token: { data: { id: "solana_So11111111111111111111111111111111111111112", type: "token" } },
          dex: { data: { id: "raydium", type: "dex" } }
        }
      }
    ],
    included: [
      {
        id: "solana_DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
        type: "token",
        attributes: {
          address: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
          name: "Bonk",
          symbol: "BONK",
          image_url: "https://example.com/bonk.png"
        }
      },
      {
        id: "solana_So11111111111111111111111111111111111111112",
        type: "token",
        attributes: {
          address: "So11111111111111111111111111111111111111112",
          name: "Wrapped SOL",
          symbol: "SOL"
        }
      },
      { id: "raydium", type: "dex", attributes: { name: "Raydium" } }
    ]
  };
}

test("parsePoolList prefers the token that matches the query and cites the endpoint", () => {
  const pools = parsePoolList(poolFixture(), "bonk", "GET /onchain/search/pools");
  assert.equal(pools.length, 1);
  assert.equal(pools[0].symbol, "BONK");
  assert.equal(pools[0].tokenAddress, "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
  assert.equal(pools[0].dexName, "Raydium");
  assert.equal(pools[0].reserve, 742000);
  assert.equal(pools[0].volume.h24, "2864000");
  assert.equal(pools[0].sourceEndpoint, "GET /onchain/search/pools");
  assert.equal(pools[0].sample, false);
  const sol = parsePoolList(poolFixture(), "SOL", "GET /onchain/search/pools");
  assert.equal(sol[0].symbol, "SOL");
  assert.equal(sol[0].price, "150");
});

test("parseOhlcv sorts candles and drops incomplete rows", () => {
    const candles = parseOhlcv({
    data: { attributes: { ohlcv_list: [[200, 1, 2, 0.5, 1.5, 10], [100, 1, 1, 1, 1, 5], [300, 1, 1, 1, null, 1]] } }
  });
  assert.deepEqual(candles.map((row) => row.timestamp), [100, 200]);
  assert.equal(candles[1].close, 1.5);
});

test("parseHolders and token info keep authority and concentration fields", () => {
  const holders = parseHolders({
    data: { attributes: { holders: [{ rank: 1, address: "Addr111111111111111111111111111111111111", percentage: "18.4", label: "Pool" }] } }
  });
  assert.equal(holders[0].percentage, 18.4);
  assert.equal(holders[0].label, "Pool");
  assert.equal(authorityState("no"), "not set");
  assert.equal(authorityState("MintAuth11111111111111111111111111111111"), "set");
  assert.equal(authorityState(undefined), "unknown");
  const info = parseTokenInfo({
    data: {
      attributes: {
        address: "Mint",
        coingecko_coin_id: "bonk",
        gt_score: "81.2",
        mint_authority: "no",
        freeze_authority: "Freeze1111111111111111111111111111111111",
        holders: { count: "100", distribution_percentage: { top_10: "43.7" } }
      }
    }
  });
  assert.equal(info.coinId, "bonk");
  assert.equal(info.gtScore, 81.2);
  assert.equal(info.mintAuthority, "not set");
  assert.equal(info.freezeAuthority, "set");
  assert.equal(info.top10Share, 43.7);
  assert.equal(info.endpoint, "GET /onchain/networks/solana/tokens/{token}/info");
});

test("parseInsights keeps CoinGecko's wording separate from Long Tail facts", () => {
  const insights = parseInsights([
    { title: "A market note", description: "Written by CoinGecko.", related_coin_ids: ["bonk"], posted_at: "2026-12-01T00:00:00Z" }
  ]);
  assert.equal(insights[0].label, "CoinGecko AI insight");
  assert.equal(insights[0].sample, false);
  assert.deepEqual(insights[0].coinIds, ["bonk"]);
});

test("the finding brief cites fields and refuses a trade score", () => {
  const pool = parsePoolList(poolFixture(), "bonk")[0];
  const brief = buildBrief(pool, {
    holders: [{ address: "A", percentage: 18.4 }, { address: "B", percentage: 9.8 }],
    info: { gtScore: 81, mintAuthority: "not set", freezeAuthority: "not set", holderCount: 10, top10Share: 43.7, coinId: "bonk", sample: false },
    insights: [{ title: "Insight", description: "From CoinGecko.", label: "CoinGecko AI insight" }],
    insightsStatus: "ready",
    now: Date.parse("2026-12-05T00:00:00Z")
  });
  assert.match(brief.headline, /volume is larger than the pool reserve/);
  assert.equal(brief.sample, false);
  assert.ok(brief.cardFacts.length <= 3);
  assert.equal(brief.cardFacts[0].field, "volume_usd.h24 and reserve_in_usd");
  assert.match(brief.cardFacts[0].endpoint, /\/onchain\/search\/pools/);
  assert.match(brief.leadCaveat, /not a guaranteed exit price/);
  assert.match(brief.context.note, /does not turn them into a buy, watch, or avoid label/);
  assert.equal(brief.verdict, undefined);
  assert.equal(brief.score, undefined);
  const blob = JSON.stringify(brief);
  assert.doesNotMatch(blob, /"score"\s*:/);
  assert.doesNotMatch(blob, /Buy \/ Watch \/ Avoid/);
});

test("sample briefs are labeled and never claim a live call", () => {
  const pool = samplePools()[0];
  const brief = buildBrief(pool, { info: pool.info, holders: pool.holders, sample: true, insightsStatus: "sample", now: Date.parse("2026-12-05T00:00:00Z") });
  assert.equal(brief.sample, true);
  assert.match(brief.cardFacts[0].endpoint, /^Sample, shaped like/);
  assert.match(brief.headline, /BONK/);
  assert.match(brief.tweet, /Illustrative sample/);
});

test("survival counts listed pools and does not treat an empty band as zero percent", () => {
  const now = Date.parse("2026-12-05T00:00:00Z");
  const pools = [
    { dexName: "PumpSwap", reserve: 50000, volume: { h24: 8000 }, createdAt: "2026-12-04T20:00:00Z" },
    { dexName: "PumpSwap", reserve: 100, volume: { h24: 10 }, createdAt: "2026-12-04T18:00:00Z" },
    { dexName: "Raydium", reserve: 20000, volume: { h24: 100 }, createdAt: "2026-11-20T00:00:00Z" },
    { dexName: "Orca", reserve: LIQUID_RESERVE_USD, volume: { h24: 1000 }, createdAt: "2026-10-01T00:00:00Z" }
  ];
  const cohorts = bucketByAge(pools, now);
  const young = cohorts.find((cohort) => cohort.id === "h24");
  assert.equal(young.listed, 2);
  assert.equal(young.liquid, 1);
  assert.equal(young.liquidShare, 0.5);
  assert.equal(young.venues[0].name, "PumpSwap");
  assert.equal(young.venues[0].launchVenue, true);
  assert.equal(isLaunchVenue("Raydium"), false);
  assert.equal(isLaunchVenue("Raydium LaunchLab"), true);
  const empty = summarizePools([]);
  assert.equal(empty.listed, 0);
  assert.equal(empty.liquidShare, null);
  assert.equal(median([4, 1, 9, 2]), 3);
});

test("the illustrative study uses the same counter and says it is a sample", () => {
  const now = Date.parse("2026-12-05T00:00:00Z");
  const study = sampleStudy(now);
  assert.equal(study.sample, true);
  assert.match(study.note, /illustrative sample/);
  assert.match(study.sourceEndpoint, /megafilter/);
  const shares = study.cohorts.map((cohort) => cohort.liquidShare);
  assert.deepEqual(shares, [0.25, 0.375, 0.5, 0.75]);
  assert.ok(study.cohorts[0].venues.some((venue) => venue.launchVenue));
});

test("blink payloads carry the brief and no transaction", () => {
  const pool = samplePools()[0];
  const brief = buildBrief(pool, { info: pool.info, holders: pool.holders, sample: true });
  const get = buildActionGet({ brief, icon: "https://example.com/mark.png", pageUrl: "https://example.com/#token=1", postUrl: "https://example.com/api/actions/brief/1" });
  const post = buildActionPost({ brief, icon: "https://example.com/mark.png" });
  const off = disabledAction({ icon: "https://example.com/mark.png", title: "Long Tail", description: "Not configured." });
  for (const payload of [get, post, off]) {
    assert.equal(Object.hasOwn(payload, "transaction"), false);
    assert.doesNotMatch(JSON.stringify(payload), /"transaction"/);
  }
  assert.equal(post.type, "completed");
  assert.match(post.description, /not a guaranteed exit price/);
  assert.match(post.description, /Powered by CoinGecko/);
  assert.equal(get.links.actions.some((action) => action.type === "external-link"), true);
});

test("config reports a plan without echoing the key, and plan limits are recognized", () => {
  const config = readConfig({ COINGECKO_API_KEY: "test-key-value", COINGECKO_API_PLAN: "pro" });
  assert.equal(config.configured, true);
  assert.equal(config.plan, "pro");
  assert.equal(config.headerName, "x-cg-pro-api-key");
  assert.equal(JSON.stringify({ plan: config.plan, configured: config.configured }).includes("test-key-value"), false);
  const demo = readConfig({ COINGECKO_API_KEY: "demo-key-value", COINGECKO_API_PLAN: "demo" });
  assert.equal(demo.base, "https://api.coingecko.com/api/v3");
  assert.equal(readConfig({}).configured, false);
  const url = megafilterUrl("https://pro-api.coingecko.com/api/v3", { id: "d7", minHour: 24, maxHour: 168 });
  assert.equal(url.searchParams.get("networks"), "solana");
  assert.equal(url.searchParams.get("pool_created_hour_min"), "24");
  assert.equal(url.searchParams.get("pool_created_hour_max"), "168");
  assert.equal(url.searchParams.get("sort"), "pool_created_at_desc");
  assert.equal(isPlanLimit({ ok: false, status: 403, payload: {} }), true);
  assert.equal(isPlanLimit({ ok: true, status: 200, payload: {} }), false);
});

test("the page credits CoinGecko beside the data and does not ship a trade score", () => {
  const html = fs.readFileSync(require("node:path").join(__dirname, "..", "index.html"), "utf8");
  assert.match(html, /Powered by CoinGecko/);
  assert.match(html, /On-chain data provided by GeckoTerminal/);
  assert.match(html, /coingecko-lockup-light\.svg/);
  assert.match(html, /geckoterminal-lockup-light\.svg/);
  assert.match(html, /How to read this/);
  assert.doesNotMatch(html, /Buy \/ Watch \/ Avoid/);
  assert.match(html, /does not recommend a trade/);
});

test("wallet parsing keeps positive balances and rejects bad addresses", () => {
  assert.equal(isSolanaAddress("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"), true);
  assert.equal(isSolanaAddress("not an address"), false);
  assert.equal(isSolanaAddress("0OIl"), false);
  const parsed = parseTokenAccounts({
    value: [
      { account: { data: { parsed: { info: { mint: "MintA111111111111111111111111111111111111", tokenAmount: { uiAmount: 0, decimals: 6 } } } } } },
      { account: { data: { parsed: { info: { mint: "MintB111111111111111111111111111111111111", tokenAmount: { uiAmount: 2.5, decimals: 6 } } } } } },
      { account: { data: { parsed: { info: { mint: "MintB111111111111111111111111111111111111", tokenAmount: { uiAmount: 1, decimals: 6 } } } } } }
    ]
  });
  const merged = mergeHoldings([parsed]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].mint.startsWith("MintB"), true);
  assert.equal(merged[0].amount, 3.5);
});
