const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createApi, getConfig } = require("./coingecko");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || (process.env.RENDER === "true" ? "0.0.0.0" : "127.0.0.1");
const MAX_BODY_BYTES = 24 * 1024;
const api = createApi();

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

async function handleApi(request, response, requestUrl) {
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
    const query = Object.fromEntries(requestUrl.searchParams.entries());
    const result = await api.handle(request.method, requestUrl.pathname, query, body);
    sendJson(response, result.status, result.body, corsHeaders);
  } catch (error) {
    if (!response.headersSent && !response.destroyed) {
      const tooLarge = error.message === "Request is too large.";
      sendJson(response, tooLarge ? 413 : 400, {
        code: "bad_request",
        message: error.message || "The request could not be completed."
      }, corsHeaders);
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

function startServer() {
  const server = http.createServer(async (request, response) => {
    const requestUrl = new URL(request.url || "/", `http://${HOST}:${PORT || 4173}`);
    if (requestUrl.pathname.startsWith("/api/")) {
      await handleApi(request, response, requestUrl);
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405);
      response.end("Method not allowed");
      return;
    }
    await serveStatic(response, requestUrl.pathname);
  });
  return server;
}

if (require.main === module) {
  const server = startServer();
  server.listen(PORT, HOST, () => {
    const address = server.address();
    const config = getConfig(process.env);
    const mode = config.configured ? `${config.plan} key configured` : "no API key, illustrative sample";
    process.stdout.write(`CoinGecko onchain: ${mode}\n`);
    process.stdout.write(`Long Tail Research is ready at http://${HOST}:${address.port}\n`);
  });
}

module.exports = { startServer };
