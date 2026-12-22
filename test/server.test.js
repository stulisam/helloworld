import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import net from "node:net";

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
    server.on("error", reject);
  });
}

async function waitForServer(port) {
  const started = Date.now();
  while (Date.now() - started < 5000) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/status`);
      if (response.ok) {
        return;
      }
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  throw new Error("server did not start");
}

test("server reports missing cookie and blocks query", async () => {
  const port = await getFreePort();
  const child = spawn(process.execPath, ["src/server.js"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, PORT: String(port), QTRADE_COOKIE: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    await waitForServer(port);

    const status = await fetch(`http://127.0.0.1:${port}/api/status`).then((res) => res.json());
    assert.equal(status.cookieConfigured, false);
    assert.equal(JSON.stringify(status).toLowerCase().includes("cookie="), false);

    const page = await fetch(`http://127.0.0.1:${port}/`).then((res) => res.text());
    assert.match(page, /债券发行信息查询/);

    const query = await fetch(`http://127.0.0.1:${port}/api/query`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        beginDate: "2026-12-22",
        endDate: "2026-12-22",
        pageNo: 1,
        pageSize: 50,
      }),
    });
    const payload = await query.json();
    assert.equal(query.status, 400);
    assert.equal(payload.code, "COOKIE_REQUIRED");
    assert.match(payload.error, /QTRADE_COOKIE/);
  } finally {
    child.kill("SIGTERM");
    await once(child, "exit").catch(() => {});
  }
});
