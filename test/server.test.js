const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const test = require("node:test");
const path = require("node:path");

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["server.js"], {
      cwd: path.resolve(__dirname, ".."),
      env: {
        ...process.env,
        PORT: "0",
        HOST: "127.0.0.1",
        COINGECKO_API_KEY: "",
        COINGECKO_API_PLAN: "demo"
      },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Server did not start.\n${output}`));
    }, 8000);
    child.stdout.on("data", (chunk) => {
      output += chunk.toString();
      const match = output.match(/ready at http:\/\/127\.0\.0\.1:(\d+)/);
      if (match && output.includes("no API key, illustrative sample")) {
        clearTimeout(timer);
        resolve({ child, port: Number(match[1]), output });
      }
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("exit", (code) => {
      if (!output.includes("ready at")) {
        clearTimeout(timer);
        reject(new Error(`Server exited ${code} before ready.\n${output}`));
      }
    });
  });
}

test("npm start path serves the page and falls back when no key is configured", async () => {
  const started = await startServer();
  try {
    assert.match(started.output, /no API key, illustrative sample/);
    const page = await fetch(`http://127.0.0.1:${started.port}/`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /Solana long-tail token research/);
    assert.match(html, /How to read this/);

    const status = await fetch(`http://127.0.0.1:${started.port}/api/status`);
    assert.equal(status.status, 200);
    const statusBody = await status.json();
    assert.equal(statusBody.configured, false);
    assert.equal(statusBody.holders, "sample");

    const markets = await fetch(`http://127.0.0.1:${started.port}/api/markets`);
    assert.equal(markets.status, 503);
    const marketsBody = await markets.json();
    assert.equal(marketsBody.code, "not_configured");
    assert.equal(JSON.stringify(marketsBody).includes("COINGECKO_API_KEY"), false);

    const script = await fetch(`http://127.0.0.1:${started.port}/app.js`);
    assert.equal(script.status, 200);
    const source = await script.text();
    assert.equal(source.includes("x-cg-demo-api-key"), false);
    assert.equal(source.includes("x-cg-pro-api-key"), false);
  } finally {
    started.child.kill();
  }
});
