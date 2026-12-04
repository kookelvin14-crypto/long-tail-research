const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || (process.env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1");
const API_BASE = "https://pro-api.coingecko.com/api/v3";
const MAX_BODY_BYTES = 24 * 1024;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function sendJson(response, status, payload, extraHeaders = {}) {
  response.writeHead(status, {
    ...extraHeaders,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(payload));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        reject(new Error("Request is too large."));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(new Error("Request body must be valid JSON."));
      }
    });
    request.on("error", reject);
  });
}

function requireCredentials() {
  const apiKey = typeof process.env.COINGECKO_API_KEY === "string"
    ? process.env.COINGECKO_API_KEY.trim()
    : "";
  if (apiKey.length < 8 || apiKey.length > 512) {
    const error = new Error("Live CoinGecko data is not configured on the server yet.");
    error.statusCode = 503;
    throw error;
  }
  return apiKey;
}

function requireAddress(value, label) {
  const address = typeof value === "string" ? value.trim() : "";
  if (!address || address.length > 100 || !/^[a-zA-Z0-9]+$/.test(address)) {
    throw new Error(`Enter a valid ${label}.`);
  }
  return address;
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

async function forwardToCoinGecko(url, apiKey, response, corsHeaders) {
  const upstream = await fetch(url, {
    headers: {
      accept: "application/json",
      "x-cg-pro-api-key": apiKey
    },
    signal: AbortSignal.timeout(20000)
  });

  const raw = await upstream.text();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    payload = { message: "CoinGecko returned an unreadable response." };
  }

  if (!upstream.ok) {
    const message = payload?.status?.error_message || payload?.error || payload?.message;
    sendJson(response, upstream.status, {
      message: typeof message === "string" ? message : "CoinGecko could not complete this request."
    }, corsHeaders);
    return;
  }

  sendJson(response, 200, payload, corsHeaders);
}

async function handleApi(request, response, pathname) {
  const corsHeaders = apiCorsHeaders(request);

  if (request.method === "OPTIONS") {
    if (!corsHeaders["Access-Control-Allow-Origin"]) {
      sendJson(response, 403, { message: "This site is not allowed to use the API." });
      return;
    }
    response.writeHead(204, {
      ...corsHeaders,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600"
    });
    response.end();
    return;
  }

  if (request.method !== "POST") {
    sendJson(response, 405, { message: "Use POST for API requests." }, corsHeaders);
    return;
  }

  let body;
  try {
    body = await readJson(request);
    const apiKey = requireCredentials();

    if (pathname === "/api/search") {
      const query = typeof body.query === "string" ? body.query.trim().slice(0, 120) : "";
      if (!query) throw new Error("Enter a token name, symbol, or mint address.");
      const url = new URL(`${API_BASE}/onchain/search/pools`);
      url.searchParams.set("query", query);
      url.searchParams.set("network", "solana");
      url.searchParams.set("include", "base_token,quote_token,dex");
      url.searchParams.set("page", "1");
      await forwardToCoinGecko(url, apiKey, response, corsHeaders);
      return;
    }

    if (pathname === "/api/token-logo") {
      const token = requireAddress(body.tokenAddress, "token address");
      const url = new URL(`${API_BASE}/onchain/networks/solana/tokens/${encodeURIComponent(token)}`);
      await forwardToCoinGecko(url, apiKey, response, corsHeaders);
      return;
    }

    if (pathname === "/api/ohlcv") {
      const pool = requireAddress(body.poolAddress, "pool address");
      const token = typeof body.tokenAddress === "string" ? body.tokenAddress.trim() : "";
      const url = new URL(`${API_BASE}/onchain/networks/solana/pools/${encodeURIComponent(pool)}/ohlcv/day`);
      url.searchParams.set("limit", "30");
      url.searchParams.set("currency", "usd");
      if (token) url.searchParams.set("token", requireAddress(token, "token address"));
      await forwardToCoinGecko(url, apiKey, response, corsHeaders);
      return;
    }

    if (pathname === "/api/holders") {
      const token = requireAddress(body.tokenAddress, "token address");
      const url = new URL(`${API_BASE}/onchain/networks/solana/tokens/${encodeURIComponent(token)}/top_holders`);
      url.searchParams.set("holders", "10");
      await forwardToCoinGecko(url, apiKey, response, corsHeaders);
      return;
    }

    sendJson(response, 404, { message: "API route not found." }, corsHeaders);
  } catch (error) {
    if (!response.headersSent && !response.destroyed) {
      sendJson(response, error.statusCode || 400, { message: error.message || "The request could not be completed." }, corsHeaders);
    }
  }
}

async function serveStatic(response, pathname) {
  const safePathname = pathname === "/" ? "/index.html" : pathname;
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(safePathname);
  } catch {
    response.writeHead(400);
    response.end("Bad request");
    return;
  }

  const filePath = path.resolve(ROOT, `.${decodedPath}`);
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const content = await fs.readFile(filePath);
    const type = mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    response.writeHead(200, {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer"
    });
    response.end(content);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("File not found");
  }
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url || "/", `http://${HOST}:${PORT}`);
  if (requestUrl.pathname.startsWith("/api/")) {
    await handleApi(request, response, requestUrl.pathname);
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405);
    response.end("Method not allowed");
    return;
  }
  await serveStatic(response, requestUrl.pathname);
});

server.listen(PORT, HOST, () => {
  process.stdout.write(`Long Tail Research is ready at http://${HOST}:${PORT}\n`);
});
