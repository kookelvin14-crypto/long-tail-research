const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("../server");

const API_KEY = "test-key-value-not-real";
const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const HOLDER = "MintB111111111111111111111111111111111111";

function jsonResponse(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(payload),
    json: async () => payload
  };
}

function poolBody(symbol, reserve, createdAt, dexName) {
  const mint = symbol === "BONK" ? BONK : "MintC111111111111111111111111111111111111";
  const dex = dexName || "Raydium";
  return {
    data: [{
      id: `solana_${mint}`,
      type: "pool",
      attributes: {
        address: "PoolAddress1111111111111111111111111111111",
        name: `${symbol} / SOL`,
        pool_created_at: createdAt,
        base_token_price_usd: "1",
        reserve_in_usd: String(reserve),
        volume_usd: { h24: "5000" },
        price_change_percentage: { h24: "1.5" },
        transactions: { h24: { buys: 4, sells: 3, buyers: 4, sellers: 3 } }
      },
      relationships: {
        base_token: { data: { id: `solana_${mint}`, type: "token" } },
        quote_token: { data: { id: "solana_So111", type: "token" } },
        dex: { data: { id: dex.toLowerCase(), type: "dex" } }
      }
    }],
    included: [
      { id: `solana_${mint}`, type: "token", attributes: { address: mint, name: symbol, symbol, image_url: "https://example.com/t.png" } },
      { id: "solana_So111", type: "token", attributes: { address: "So11111111111111111111111111111111111111112", name: "Wrapped SOL", symbol: "SOL" } },
      { id: dex.toLowerCase(), type: "dex", attributes: { name: dex } }
    ]
  };
}

function tokenAccount(mint, amount) {
  return {
    account: {
      data: {
        parsed: {
          info: {
            mint,
            tokenAmount: { uiAmount: amount, decimals: 6 }
          }
        }
      }
    }
  };
}

function start(fetchImpl, env) {
  const server = createServer({
    env: Object.assign({ COINGECKO_API_KEY: API_KEY, COINGECKO_API_PLAN: "pro" }, env || {}),
    fetchImpl,
    cache: false
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function request(server, method, route, body) {
  const port = server.address().port;
  const response = await fetch(`http://127.0.0.1:${port}${route}`, {
    method,
    headers: { accept: "application/json", "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = text;
  }
  return { status: response.status, payload, headers: response.headers };
}

test("status never returns the API key and live search is refused without one", async () => {
  const calls = [];
  const server = await start(async (url, options) => {
    calls.push({ url: String(url), key: options.headers["x-cg-pro-api-key"] });
    return jsonResponse(200, poolBody("BONK", 1000, new Date().toISOString()));
  });
  try {
    const status = await request(server, "GET", "/api/status");
    assert.equal(status.status, 200);
    assert.equal(status.payload.configured, true);
    assert.equal(status.payload.plan, "pro");
    assert.equal(status.payload.poweredBy, "Powered by CoinGecko");
    assert.equal(JSON.stringify(status.payload).includes(API_KEY), false);

    const search = await request(server, "POST", "/api/search", { query: "bonk" });
    assert.equal(search.status, 200);
    assert.equal(search.payload.pools[0].symbol, "BONK");
    assert.equal(search.payload.sample, false);
    assert.equal(calls[0].key, API_KEY);
    assert.equal(JSON.stringify(search.payload).includes(API_KEY), false);
    assert.match(calls[0].url, /\/onchain\/search\/pools\?/);
  } finally {
    server.close();
  }

  const bare = await start(async () => jsonResponse(200, {}), { COINGECKO_API_KEY: "" });
  try {
    const blocked = await request(bare, "POST", "/api/search", { query: "bonk" });
    assert.equal(blocked.status, 503);
    assert.match(blocked.payload.message, /not configured/);
    const study = await request(bare, "GET", "/api/study");
    assert.equal(study.payload.sample, true);
    assert.match(study.payload.note, /illustrative sample/);
  } finally {
    bare.close();
  }
});

test("the pool-age study calls megafilter and falls back when the plan rejects it", async () => {
  const calls = [];
  const now = Date.now();
  const server = await start(async (url) => {
    const address = String(url);
    calls.push(address);
    if (!address.includes("megafilter")) return jsonResponse(404, {});
    const parsed = new URL(address);
    const max = Number(parsed.searchParams.get("pool_created_hour_max"));
    const created = new Date(now - Math.max(1, max - 1) * 3600000).toISOString();
    const reserve = max > 24 ? 50000 : 500;
    const dex = max < 48 ? "PumpSwap" : "Orca";
    return jsonResponse(200, poolBody("BONK", reserve, created, dex));
  });
  try {
    const study = await request(server, "GET", "/api/study");
    assert.equal(study.status, 200);
    assert.equal(study.payload.source, "megafilter");
    assert.equal(study.payload.sample, false);
    assert.equal(calls.filter((url) => url.includes("megafilter")).length, 4);
    assert.ok(study.payload.cohorts.every((cohort) => cohort.listed === 1));
    const young = study.payload.cohorts.find((cohort) => cohort.id === "h24");
    assert.equal(young.liquid, 0);
    assert.equal(young.venues[0].launchVenue, true);
  } finally {
    server.close();
  }

  const fallbackCalls = [];
  const limited = await start(async (url) => {
    fallbackCalls.push(String(url));
    if (String(url).includes("megafilter")) {
      return jsonResponse(403, { status: { error_message: "Analyst plan required" } });
    }
    return jsonResponse(200, poolBody("BONK", 25000, new Date().toISOString(), "PumpSwap"));
  });
  try {
    const study = await request(limited, "GET", "/api/study");
    assert.equal(study.payload.source, "new_pools");
    assert.equal(study.payload.limited, true);
    assert.match(study.payload.note, /not available/);
    assert.ok(fallbackCalls.some((url) => url.includes("/new_pools")));
    assert.equal(JSON.stringify(study.payload).includes(API_KEY), false);
  } finally {
    limited.close();
  }
});

test("the blink serves a completed brief and does not build a transaction", async () => {
  const server = await start(async (url) => {
    const address = String(url);
    if (address.includes("/info")) {
      return jsonResponse(200, {
        data: {
          attributes: {
            address: BONK,
            name: "Bonk",
            symbol: "BONK",
            coingecko_coin_id: "bonk",
            gt_score: 80,
            mint_authority: "no",
            freeze_authority: "no",
            holders: { count: 10, distribution_percentage: { top_10: "40" } }
          }
        }
      });
    }
    if (address.includes("/top_holders")) {
      return jsonResponse(200, {
        data: { attributes: { holders: [{ address: HOLDER, percentage: "22" }] } }
      });
    }
    if (address.includes("/insights")) {
      return jsonResponse(200, [{
        title: "Coin note",
        description: "From CoinGecko.",
        related_coin_ids: ["bonk"],
        posted_at: "2026-12-01T00:00:00Z"
      }]);
    }
    return jsonResponse(200, poolBody("BONK", 1000, "2024-01-01T00:00:00Z"));
  });
  try {
    const discovery = await request(server, "GET", "/actions.json");
    assert.equal(discovery.payload.rules[0].pathPattern, "/brief/*");
    const get = await request(server, "GET", `/api/actions/brief/${BONK}`);
    assert.equal(get.payload.type, "action");
    assert.equal(Object.hasOwn(get.payload, "transaction"), false);
    assert.equal(get.headers.get("access-control-allow-origin"), "*");
    assert.match(get.payload.description, /Powered by CoinGecko/);
    const post = await request(server, "POST", `/brief/${BONK}`, { account: HOLDER });
    assert.equal(post.payload.type, "completed");
    assert.equal(Object.hasOwn(post.payload, "transaction"), false);
    assert.match(post.payload.description, /volume_usd\.h24/);
    assert.match(post.payload.description, /does not recommend/);
  } finally {
    server.close();
  }
});

test("a read-only wallet request parses RPC accounts and does not send a CoinGecko key to Solana", async () => {
  const calls = [];
  const server = await start(async (url, options) => {
    calls.push({
      url: String(url),
      body: options.body || "",
      key: options.headers["x-cg-pro-api-key"] || ""
    });
    if (String(url).includes("coingecko")) {
      return jsonResponse(200, {
        data: {
          attributes: {
            address: HOLDER,
            name: "Example",
            symbol: "EX",
            price_usd: "2"
          }
        }
      });
    }
    const body = JSON.parse(options.body);
    if (body.method === "getBalance") return jsonResponse(200, { result: { context: { slot: 1 }, value: 1500000000 } });
    const programId = body.params[1] && body.params[1].programId;
    if (programId && programId.startsWith("Tokenz")) return jsonResponse(200, { result: { value: [] } });
    return jsonResponse(200, { result: { value: [tokenAccount(HOLDER, 4)] } });
  });
  try {
    const bad = await request(server, "POST", "/api/wallet", { address: "nope" });
    assert.equal(bad.status, 400);
    const wallet = await request(server, "POST", "/api/wallet", { address: BONK });
    assert.equal(wallet.status, 200);
    assert.equal(wallet.payload.sol, 1.5);
    assert.equal(wallet.payload.tokens[0].symbol, "EX");
    assert.equal(wallet.payload.tokens[0].value, 8);
    assert.match(wallet.payload.note, /Read-only/);
    const rpcCalls = calls.filter((call) => !call.url.includes("coingecko"));
    assert.ok(rpcCalls.every((call) => call.key === ""));
    assert.ok(rpcCalls.every((call) => !JSON.parse(call.body).method.toLowerCase().includes("send")));
  } finally {
    server.close();
  }
});
