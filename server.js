const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createApi, getConfig } = require("./coingecko");
const { buildBrief } = require("./lib/brief");
const sample = require("./lib/sample");
const solana = require("./lib/solana");
const actions = require("./lib/actions");

const ROOT = __dirname;
const MAX_BODY_BYTES = 24 * 1024;
const SOLANA_CHAIN = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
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

function apiCorsHeaders(request) {
  const origin = request.headers.origin || "";
  const allowedOrigins = (process.env.FRONTEND_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return origin && allowedOrigins.includes(origin)
    ? { "Access-Control-Allow-Origin": origin, "Vary": "Origin" }
    : {};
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

function publicOrigin(request, env) {
  if (env.PUBLIC_BASE_URL) return String(env.PUBLIC_BASE_URL).replace(/\/$/, "");
  const forwarded = request.headers["x-forwarded-proto"];
  const proto = (Array.isArray(forwarded) ? forwarded[0] : forwarded || "http").split(",")[0].trim();
  const host = request.headers["x-forwarded-host"] || request.headers.host || "localhost";
  return `${proto}://${host}`;
}

async function rpcCall(fetchImpl, rpcUrl, method, params) {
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

async function readWallet(api, fetchImpl, rpcUrl, address) {
  const [balance, spl, token2022] = await Promise.all([
    rpcCall(fetchImpl, rpcUrl, "getBalance", [address]),
    rpcCall(fetchImpl, rpcUrl, "getTokenAccountsByOwner", [address, { programId: solana.TOKEN_PROGRAM }, { encoding: "jsonParsed" }]),
    rpcCall(fetchImpl, rpcUrl, "getTokenAccountsByOwner", [address, { programId: solana.TOKEN_2022_PROGRAM }, { encoding: "jsonParsed" }])
  ]);
  const lamports = typeof balance === "number" ? balance : balance?.value;
  const holdings = solana.mergeHoldings([
    solana.parseTokenAccounts(spl),
    solana.parseTokenAccounts(token2022)
  ]).slice(0, 15);
  const config = api.getConfig();
  const priced = [];
  for (const item of holdings.slice(0, 8)) {
    if (!config.configured) {
      priced.push({ ...item, symbol: "", name: "", price: null, value: null, imageUrl: "" });
      continue;
    }
    try {
      const market = await api.tokenMarket(item.mint);
      const value = market && market.price !== null && item.amount !== null ? market.price * item.amount : null;
      priced.push({
        ...item,
        symbol: market?.symbol || "",
        name: market?.name || "",
        price: market?.price ?? null,
        value,
        imageUrl: market?.imageUrl || ""
      });
    } catch {
      priced.push({ ...item, symbol: "", name: "", price: null, value: null, imageUrl: "" });
    }
  }
  priced.push(...holdings.slice(8).map((item) => ({ ...item, symbol: "", name: "", price: null, value: null, imageUrl: "" })));
  return {
    address,
    sol: typeof lamports === "number" ? lamports / 1_000_000_000 : null,
    tokens: priced,
    priced: config.configured,
    note: "Read-only Solana account data. Nothing was signed and no funds can move from this request. Token rows are ordered by amount, not by dollar value, until a price is attached."
  };
}

function infoFromToken(body) {
  if (!body) return null;
  return {
    gtScore: body.gtScore ?? null,
    mintAuthority: body.mintAuthority || "unknown",
    freezeAuthority: body.freezeAuthority || "unknown",
    holderCount: body.holderCount ?? null,
    top10Share: body.top10Share ?? null,
    coinId: body.coinId || "",
    imageUrl: body.imageUrl || "",
    sample: false,
    endpoint: "GET /onchain/networks/solana/tokens/{token}/info"
  };
}

async function liveBrief(api, mint) {
  const search = await api.handle("POST", "/api/search", {}, { query: mint });
  if (search.status !== 200) {
    throw Object.assign(new Error(search.body?.message || "CoinGecko could not search this mint."), { statusCode: search.status });
  }
  const pools = (search.body.pools || []).slice().sort((left, right) => (right.reserve || 0) - (left.reserve || 0));
  if (!pools.length) return null;
  const pool = pools[0];
  const token = await api.handle("POST", "/api/token", {}, { tokenAddress: pool.tokenAddress });
  const body = token.status === 200 ? token.body : {};
  let insights = [];
  let insightsStatus = "empty";
  if (body.coinId) {
    const insight = await api.handle("POST", "/api/insights", {}, { coinId: body.coinId });
    if (insight.status === 200) {
      insights = insight.body.insights || [];
      insightsStatus = insight.body.insightsStatus || (insights.length ? "ready" : "empty");
    } else {
      insightsStatus = "unavailable";
    }
  }
  return buildBrief(pool, {
    info: infoFromToken(body),
    holders: body.holders || [],
    insights,
    insightsStatus,
    sample: false,
    observedAt: new Date().toISOString()
  });
}

function createServer(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const api = options.api || createApi({ env, fetchImpl, now: options.now });
  const rpcUrl = env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";

  async function handleAction(request, response, mint) {
    const headers = actionHeaders();
    if (request.method === "OPTIONS") {
      response.writeHead(204, headers);
      response.end();
      return;
    }
    const origin = publicOrigin(request, env);
    const icon = `${origin}/brand/mark.png`;
    const pageUrl = `${origin}/#token=${encodeURIComponent(mint)}`;
    const postUrl = `${origin}/api/actions/brief/${encodeURIComponent(mint)}`;
    try {
      if (!solana.isSolanaAddress(mint)) {
        sendJson(response, 200, actions.disabledAction({
          icon,
          title: "Long Tail research brief",
          description: "That mint address is not valid."
        }), headers);
        return;
      }
      let brief;
      if (!api.getConfig().configured) {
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
        brief = await liveBrief(api, mint);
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

  async function handleApi(request, response, requestUrl) {
    const pathname = requestUrl.pathname;
    if (pathname.startsWith("/api/actions/brief/")) {
      const mint = decodeURIComponent(pathname.slice("/api/actions/brief/".length).replace(/\/$/, ""));
      await handleAction(request, response, mint);
      return;
    }

    const corsHeaders = apiCorsHeaders(request);
    if (request.method === "OPTIONS") {
      if (!corsHeaders["Access-Control-Allow-Origin"]) {
        sendJson(response, 403, { code: "forbidden", message: "This site is not allowed to use the API." });
        return;
      }
      response.writeHead(204, {
        ...corsHeaders,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "600"
      });
      response.end();
      return;
    }

    if (request.method !== "GET" && request.method !== "POST") {
      sendJson(response, 405, { code: "method", message: "Use GET or POST for API requests." }, corsHeaders);
      return;
    }

    try {
      const body = request.method === "POST" ? await readJson(request) : {};
      if (pathname === "/api/wallet" && request.method === "POST") {
        const address = typeof body.address === "string" ? body.address.trim() : "";
        if (!solana.isSolanaAddress(address)) {
          sendJson(response, 400, { code: "bad_request", message: "Enter a Solana address." }, corsHeaders);
          return;
        }
        const wallet = await readWallet(api, fetchImpl, rpcUrl, address);
        sendJson(response, 200, wallet, corsHeaders);
        return;
      }
      const query = Object.fromEntries(requestUrl.searchParams.entries());
      const result = await api.handle(request.method, pathname, query, body);
      sendJson(response, result.status, result.body, corsHeaders);
    } catch (error) {
      if (!response.headersSent && !response.destroyed) {
        sendJson(response, error.statusCode || 400, {
          code: "bad_request",
          message: error.message || "The request could not be completed."
        }, corsHeaders);
      }
    }
  }

  async function serveStatic(response, pathname, method) {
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
      if (method === "HEAD") response.end();
      else response.end(content);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("File not found");
    }
  }

  return http.createServer(async (request, response) => {
    const requestHost = request.headers.host || "localhost";
    const requestUrl = new URL(request.url || "/", `http://${requestHost}`);
    const pathname = requestUrl.pathname;

    if (pathname === "/actions.json" || pathname === "/.well-known/actions.json") {
      sendJson(response, 200, {
        rules: [{ pathPattern: "/brief/*", apiPath: "/api/actions/brief/*" }]
      }, actionHeaders());
      return;
    }

    const humanBrief = pathname.match(/^\/brief\/([^/]+)\/?$/);
    if (humanBrief && (request.method !== "GET" || String(request.headers.accept || "").includes("application/json"))) {
      await handleAction(request, response, decodeURIComponent(humanBrief[1]));
      return;
    }

    if (pathname.startsWith("/api/")) {
      await handleApi(request, response, requestUrl);
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Method not allowed");
      return;
    }
    await serveStatic(response, pathname, request.method);
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  const host = process.env.HOST || (process.env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1");
  const server = createServer();
  server.listen(port, host, () => {
    const address = server.address();
    const config = getConfig(process.env);
    const mode = config.configured ? `${config.plan} key configured` : "no API key, illustrative sample";
    process.stdout.write(`CoinGecko onchain: ${mode}\n`);
    process.stdout.write(`Long Tail Research is ready at http://${host}:${address.port}\n`);
  });
}

module.exports = { createServer };
