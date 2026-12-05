const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const cg = require("./coingecko");
const pools = require("./lib/pools");
const survival = require("./lib/survival");
const { buildBrief } = require("./lib/brief");
const sample = require("./lib/sample");
const solana = require("./lib/solana");
const actions = require("./lib/actions");

const ROOT = __dirname;
const MAX_BODY_BYTES = 24 * 1024;
const CACHE_MS = 45_000;
const SOLANA_CHAIN = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon"
};

function sendJson(response, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Length": Buffer.byteLength(body),
    ...extraHeaders
  });
  response.end(body);
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request is too large."), { statusCode: 413 }));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(Object.assign(new Error("Request body must be valid JSON."), { statusCode: 400 }));
      }
    });
    request.on("error", reject);
  });
}

function requireAddress(value, label) {
  const address = typeof value === "string" ? value.trim() : "";
  if (!address || address.length > 100 || !/^[a-zA-Z0-9]+$/.test(address)) {
    throw Object.assign(new Error(`Enter a valid ${label}.`), { statusCode: 400 });
  }
  return address;
}

function requireCoinId(value) {
  const coinId = typeof value === "string" ? value.trim() : "";
  if (!coinId || coinId.length > 80 || !/^[a-z0-9-]+$/.test(coinId)) {
    throw Object.assign(new Error("Enter a CoinGecko coin id."), { statusCode: 400 });
  }
  return coinId;
}

function publicOrigin(request, env) {
  if (env.PUBLIC_BASE_URL) return String(env.PUBLIC_BASE_URL).replace(/\/$/, "");
  const forwarded = request.headers["x-forwarded-proto"];
  const proto = (Array.isArray(forwarded) ? forwarded[0] : forwarded || "http").split(",")[0].trim();
  const host = request.headers["x-forwarded-host"] || request.headers.host || "localhost";
  return `${proto}://${host}`;
}

function actionHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, Content-Encoding, Accept-Encoding",
    "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
    "X-Action-Version": "2.4",
    "X-Blockchain-Ids": SOLANA_CHAIN
  };
}

async function cgFetch(url, config, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: {
      accept: "application/json",
      [config.headerName]: config.key
    },
    signal: AbortSignal.timeout(20000)
  });
  const raw = await response.text();
  let payload;
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    payload = { message: "CoinGecko returned an unreadable response." };
  }
  return { ok: response.ok, status: response.status, payload };
}

async function cached(cache, key, loader) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await loader();
  cache.set(key, { expires: Date.now() + CACHE_MS, value });
  return value;
}

function statusPayload(config) {
  return {
    configured: config.configured,
    plan: config.plan,
    network: "solana",
    attribution: "On-chain data provided by GeckoTerminal",
    poweredBy: "Powered by CoinGecko",
    sample: !config.configured
  };
}

async function loadStudy(config, fetchImpl) {
  const pages = [];
  for (const cohort of cg.COHORTS) {
    const result = await cgFetch(cg.megafilterUrl(config.base, cohort), config, fetchImpl);
    if (cg.isPlanLimit(result) || result.status === 404) {
      return loadNewPoolStudy(config, fetchImpl, cg.upstreamMessage(result.payload, survival.FALLBACK_NOTE));
    }
    if (!result.ok) {
      throw Object.assign(new Error(cg.upstreamMessage(result.payload, "The pool-age study could not be loaded.")), { statusCode: result.status || 502 });
    }
    const now = Date.now();
    const matched = pools.parsePoolList(result.payload, "", cg.ENDPOINTS.megafilter).filter((pool) => {
      const hours = survival.ageHours(pool.createdAt, now);
      return hours === null || (hours >= cohort.minHour && hours < cohort.maxHour);
    });
    pages.push(...matched.map((pool) => ({ ...pool, cohortId: cohort.id })));
  }
  const cohorts = cg.COHORTS.map((cohort) => ({
    ...cohort,
    ...survival.summarizePools(pages.filter((pool) => pool.cohortId === cohort.id))
  }));
  return {
    sample: false,
    source: "megafilter",
    sourceEndpoint: cg.ENDPOINTS.megafilter,
    thresholds: { liquidReserveUsd: survival.LIQUID_RESERVE_USD, activeVolumeUsd: survival.ACTIVE_VOLUME_USD },
    note: survival.STUDY_NOTE,
    cohorts,
    fetchedAt: new Date().toISOString()
  };
}

async function loadNewPoolStudy(config, fetchImpl, reason) {
  const result = await cgFetch(cg.poolsUrl(config.base, "new"), config, fetchImpl);
  if (!result.ok) {
    throw Object.assign(new Error(cg.upstreamMessage(result.payload, "New pools could not be loaded.")), { statusCode: result.status || 502 });
  }
  const parsed = pools.parsePoolList(result.payload, "", cg.ENDPOINTS.new);
  return {
    sample: false,
    source: "new_pools",
    sourceEndpoint: cg.ENDPOINTS.new,
    limited: true,
    thresholds: { liquidReserveUsd: survival.LIQUID_RESERVE_USD, activeVolumeUsd: survival.ACTIVE_VOLUME_USD },
    note: `${survival.FALLBACK_NOTE} ${reason ? `CoinGecko said: ${reason}` : ""}`.trim(),
    cohorts: survival.bucketByAge(parsed),
    fetchedAt: new Date().toISOString()
  };
}

async function researchMint(mint, config, fetchImpl) {
  const search = await cgFetch(cg.poolsUrl(config.base, "search", mint), config, fetchImpl);
  if (!search.ok) {
    throw Object.assign(new Error(cg.upstreamMessage(search.payload, "CoinGecko could not search this mint.")), { statusCode: search.status || 502 });
  }
  const found = pools.parsePoolList(search.payload, mint, cg.ENDPOINTS.search);
  if (!found.length) return null;
  found.sort((left, right) => (right.reserve || 0) - (left.reserve || 0));
  const pool = found[0];
  const [infoResult, holdersResult] = await Promise.all([
    cgFetch(cg.tokenInfoUrl(config.base, pool.tokenAddress), config, fetchImpl).catch(() => null),
    cgFetch(cg.holdersUrl(config.base, pool.tokenAddress), config, fetchImpl).catch(() => null)
  ]);
  const info = infoResult?.ok ? pools.parseTokenInfo(infoResult.payload) : null;
  const holders = holdersResult?.ok ? pools.parseHolders(holdersResult.payload) : [];
  let insights = [];
  let insightsStatus = "empty";
  if (info?.coinId) {
    const insightResult = await cgFetch(cg.insightsUrl(config.base, info.coinId), config, fetchImpl).catch(() => null);
    if (insightResult?.ok) {
      insights = pools.parseInsights(insightResult.payload);
      insightsStatus = insights.length ? "ready" : "empty";
    } else if (insightResult && cg.isPlanLimit(insightResult)) {
      insightsStatus = "unavailable";
    } else {
      insightsStatus = "unavailable";
    }
  }
  return buildBrief(pool, { info, holders, insights, insightsStatus, sample: false, observedAt: new Date().toISOString() });
}

async function readWallet(address, config, fetchImpl, rpcUrl) {
  async function rpc(method, params) {
    const response = await fetchImpl(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(15000)
    });
    const payload = await response.json();
    if (payload.error) {
      throw Object.assign(new Error(payload.error.message || "Solana RPC rejected the request."), { statusCode: 502 });
    }
    return payload.result;
  }

  const [balance, spl, token2022] = await Promise.all([
    rpc("getBalance", [address]),
    rpc("getTokenAccountsByOwner", [address, { programId: solana.TOKEN_PROGRAM }, { encoding: "jsonParsed" }]),
    rpc("getTokenAccountsByOwner", [address, { programId: solana.TOKEN_2022_PROGRAM }, { encoding: "jsonParsed" }])
  ]);
  const holdings = solana.mergeHoldings([
    solana.parseTokenAccounts(spl),
    solana.parseTokenAccounts(token2022)
  ]).slice(0, 15);

  let priced = holdings.map((item) => ({ ...item, symbol: "", name: "", price: null, value: null, imageUrl: "" }));
  if (config.configured) {
    priced = await Promise.all(holdings.slice(0, 8).map(async (item) => {
      try {
        const result = await cgFetch(cg.tokenUrl(config.base, item.mint), config, fetchImpl);
        if (!result.ok) return { ...item, symbol: "", name: "", price: null, value: null, imageUrl: "" };
        const token = pools.parseTokenData(result.payload);
        const value = token.price !== null && item.amount !== null ? token.price * item.amount : null;
        return { ...item, symbol: token.symbol, name: token.name, price: token.price, value, imageUrl: token.imageUrl };
      } catch {
        return { ...item, symbol: "", name: "", price: null, value: null, imageUrl: "" };
      }
    }));
    priced.push(...holdings.slice(8).map((item) => ({ ...item, symbol: "", name: "", price: null, value: null, imageUrl: "" })));
  }

  return {
    address,
    sol: typeof balance === "number" ? balance / 1_000_000_000 : (typeof balance?.value === "number" ? balance.value / 1_000_000_000 : null),
    tokens: priced,
    priced: config.configured,
    note: "Read-only Solana account data. Nothing was signed and no funds can move from this request. Token rows are ordered by amount, not by dollar value, until a price is attached."
  };
}

function createServer(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || fetch;
  const cache = options.cache === false ? null : new Map();
  const rpcUrl = env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

  async function remember(key, loader) {
    if (!cache) return loader();
    return cached(cache, key, loader);
  }

  async function handleAction(request, response, mint) {
    const headers = actionHeaders();
    if (request.method === "OPTIONS") {
      response.writeHead(204, headers);
      response.end();
      return;
    }
    const config = cg.readConfig(env);
    const origin = publicOrigin(request, env);
    const icon = `${origin}/brand/mark.png`;
    const pageUrl = `${origin}/#token=${encodeURIComponent(mint)}`;
    const postUrl = `${origin}/api/actions/brief/${encodeURIComponent(mint)}`;
    try {
      if (!solana.isSolanaAddress(mint) && !/^[a-zA-Z0-9]{32,100}$/.test(mint)) {
        sendJson(response, 200, actions.disabledAction({
          icon,
          title: "Long Tail research brief",
          description: "That mint address is not valid."
        }), headers);
        return;
      }
      let brief;
      if (!config.configured) {
        const match = sample.samplePools().find((pool) => pool.tokenAddress === mint);
        if (!match) {
          sendJson(response, 200, actions.disabledAction({
            icon,
            title: "Long Tail research brief",
            description: "Live CoinGecko data is not configured on this server, and this mint is not in the illustrative sample."
          }), headers);
          return;
        }
        brief = buildBrief(match, { info: match.info, holders: match.holders, sample: true, insightsStatus: "sample" });
      } else {
        brief = await remember(`brief:${mint}`, () => researchMint(mint, config, fetchImpl));
        if (!brief) {
          sendJson(response, 200, actions.disabledAction({
            icon,
            title: "Long Tail research brief",
            description: "CoinGecko returned no Solana pool for this mint. No sample figures were substituted."
          }), headers);
          return;
        }
      }
      const payload = request.method === "POST"
        ? actions.buildActionPost({ brief, icon })
        : actions.buildActionGet({ brief, icon, pageUrl, postUrl });
      sendJson(response, 200, payload, headers);
    } catch (error) {
      sendJson(response, 200, actions.disabledAction({
        icon,
        title: "Long Tail research brief",
        description: error.message || "The brief could not be prepared."
      }), headers);
    }
  }

  return http.createServer(async (request, response) => {
    const host = request.headers.host || "localhost";
    const requestUrl = new URL(request.url || "/", `http://${host}`);
    const pathname = requestUrl.pathname;
    const config = cg.readConfig(env);

    if (pathname === "/actions.json" || pathname === "/.well-known/actions.json") {
      sendJson(response, 200, {
        rules: [{ pathPattern: "/brief/*", apiPath: "/api/actions/brief/*" }]
      }, actionHeaders());
      return;
    }

    const briefMatch = pathname.match(/^\/(?:api\/actions\/brief|brief)\/([^/]+)\/?$/);
    if (briefMatch && (pathname.startsWith("/api/actions/") || request.method !== "GET" || String(request.headers.accept || "").includes("application/json"))) {
      if (!["GET", "POST", "OPTIONS"].includes(request.method)) {
        sendJson(response, 405, { message: "Use GET or POST for the brief action." }, actionHeaders());
        return;
      }
      await handleAction(request, response, decodeURIComponent(briefMatch[1]));
      return;
    }

    if (pathname.startsWith("/api/")) {
      try {
        if (request.method === "GET" && pathname === "/api/status") {
          sendJson(response, 200, statusPayload(config));
          return;
        }
        if (request.method === "GET" && pathname === "/api/study") {
          if (!config.configured) {
            sendJson(response, 200, sample.sampleStudy());
            return;
          }
          const study = await remember("study", () => loadStudy(config, fetchImpl));
          sendJson(response, 200, study);
          return;
        }
        if (request.method !== "POST") {
          sendJson(response, 405, { message: "Use POST for this API route." });
          return;
        }
        const body = await readJson(request);

        if (pathname === "/api/search" || pathname === "/api/markets") {
          if (!config.configured) {
            sendJson(response, 503, { message: "Live CoinGecko data is not configured on the server yet. The illustrative sample stays on the page and is labeled as a sample." });
            return;
          }
          const kind = pathname === "/api/search" ? "search" : body.feed;
          if (pathname === "/api/markets" && !["trending", "new", "top"].includes(kind)) {
            throw Object.assign(new Error("Choose trending, new, or top pools."), { statusCode: 400 });
          }
          const query = pathname === "/api/search" ? String(body.query || "").trim().slice(0, 120) : "";
          if (pathname === "/api/search" && !query) {
            throw Object.assign(new Error("Enter a token name, symbol, or mint address."), { statusCode: 400 });
          }
          const endpoint = cg.ENDPOINTS[kind];
          const result = await remember(`${kind}:${query}`, () => cgFetch(cg.poolsUrl(config.base, kind, query), config, fetchImpl));
          if (!result.ok) {
            sendJson(response, result.status || 502, { message: cg.upstreamMessage(result.payload, "CoinGecko could not complete this request.") });
            return;
          }
          sendJson(response, 200, {
            sample: false,
            feed: kind,
            sourceEndpoint: endpoint,
            pools: pools.parsePoolList(result.payload, query, endpoint)
          });
          return;
        }

        if (!config.configured && pathname !== "/api/wallet") {
          sendJson(response, 503, { message: "Live CoinGecko data is not configured on the server yet." });
          return;
        }

        if (pathname === "/api/ohlcv") {
          const poolAddress = requireAddress(body.poolAddress, "pool address");
          const tokenAddress = body.tokenAddress ? requireAddress(body.tokenAddress, "token address") : "";
          const result = await cgFetch(cg.ohlcvUrl(config.base, poolAddress, tokenAddress), config, fetchImpl);
          if (!result.ok) {
            sendJson(response, result.status || 502, { message: cg.upstreamMessage(result.payload, "Candles could not be loaded.") });
            return;
          }
          sendJson(response, 200, { sample: false, sourceEndpoint: cg.ENDPOINTS.ohlcv, candles: pools.parseOhlcv(result.payload) });
          return;
        }

        if (pathname === "/api/holders") {
          const tokenAddress = requireAddress(body.tokenAddress, "token address");
          const result = await cgFetch(cg.holdersUrl(config.base, tokenAddress), config, fetchImpl);
          if (!result.ok) {
            sendJson(response, result.status || 502, { message: cg.upstreamMessage(result.payload, "Holder snapshot could not be loaded.") });
            return;
          }
          sendJson(response, 200, { sample: false, sourceEndpoint: cg.ENDPOINTS.holders, holders: pools.parseHolders(result.payload) });
          return;
        }

        if (pathname === "/api/token-info") {
          const tokenAddress = requireAddress(body.tokenAddress, "token address");
          const result = await cgFetch(cg.tokenInfoUrl(config.base, tokenAddress), config, fetchImpl);
          if (!result.ok) {
            sendJson(response, result.status || 502, { message: cg.upstreamMessage(result.payload, "Token info could not be loaded.") });
            return;
          }
          sendJson(response, 200, { sample: false, sourceEndpoint: cg.ENDPOINTS.info, info: pools.parseTokenInfo(result.payload) });
          return;
        }

        if (pathname === "/api/insights") {
          const coinId = requireCoinId(body.coinId);
          const result = await cgFetch(cg.insightsUrl(config.base, coinId), config, fetchImpl);
          if (!result.ok) {
            const status = cg.isPlanLimit(result) ? "unavailable" : "error";
            sendJson(response, 200, {
              sample: false,
              sourceEndpoint: cg.ENDPOINTS.insights,
              insightsStatus: status,
              insights: [],
              message: cg.upstreamMessage(result.payload, "Coin Insights could not be loaded.")
            });
            return;
          }
          const insights = pools.parseInsights(result.payload);
          sendJson(response, 200, {
            sample: false,
            sourceEndpoint: cg.ENDPOINTS.insights,
            insightsStatus: insights.length ? "ready" : "empty",
            insights
          });
          return;
        }

        if (pathname === "/api/wallet") {
          const address = typeof body.address === "string" ? body.address.trim() : "";
          if (!solana.isSolanaAddress(address)) {
            throw Object.assign(new Error("Enter a Solana address."), { statusCode: 400 });
          }
          const wallet = await readWallet(address, config, fetchImpl, rpcUrl);
          sendJson(response, 200, wallet);
          return;
        }

        sendJson(response, 404, { message: "API route not found." });
      } catch (error) {
        if (!response.headersSent && !response.destroyed) {
          sendJson(response, error.statusCode || 400, { message: error.message || "The request could not be completed." });
        }
      }
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Method not allowed");
      return;
    }

    const briefPage = pathname.match(/^\/brief\/([^/]+)\/?$/);
    const staticPath = briefPage ? "/index.html" : (pathname === "/" ? "/index.html" : pathname);
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(staticPath);
    } catch {
      response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Bad request");
      return;
    }
    if (decodedPath.split("/").some((part) => part.startsWith("."))) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Forbidden");
      return;
    }
    const filePath = path.resolve(ROOT, `.${decodedPath}`);
    if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${path.sep}`)) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Forbidden");
      return;
    }
    try {
      const content = await fs.readFile(filePath);
      const type = mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
      response.writeHead(200, {
        "Content-Type": type,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Cache-Control": type.startsWith("text/html") ? "no-cache" : "public, max-age=300"
      });
      if (request.method === "HEAD") response.end();
      else response.end(content);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("File not found");
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  const host = process.env.HOST || (process.env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1");
  const server = createServer();
  server.listen(port, host, () => {
    process.stdout.write(`Long Tail Research is ready at http://${host}:${port}\n`);
  });
}

module.exports = { createServer };
