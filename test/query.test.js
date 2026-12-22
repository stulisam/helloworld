import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  DEFAULT_BODY,
  buildQueryBody,
  buildRequestHeaders,
  extractRows,
  queryIssueInfo,
} from "../src/query.js";

function startMockApi(handler) {
  const server = http.createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        url: `http://127.0.0.1:${port}/query`,
      });
    });
  });
}

test("buildQueryBody keeps defaults and applies UI filters", () => {
  const body = buildQueryBody({
    pageNo: "2",
    pageSize: "20",
    beginDate: "2026-12-01",
    endDate: "2026-12-22",
    keyword: "国债, 地方债",
  });

  assert.equal(body.pageNo, 2);
  assert.equal(body.pageSize, 20);
  assert.equal(body.beginDate, "2026-12-01");
  assert.equal(body.endDate, "2026-12-22");
  assert.deepEqual(body.keywords, ["国债", "地方债"]);
  assert.deepEqual(body.guarantor, DEFAULT_BODY.guarantor);
  assert.equal(body.selfOperatorType, 0);
});

test("missing cookie does not call the remote API", async () => {
  const previous = process.env.QTRADE_COOKIE;
  delete process.env.QTRADE_COOKIE;

  let called = false;
  const mock = await startMockApi((_req, res) => {
    called = true;
    res.end("{}");
  });

  try {
    await assert.rejects(
      () => queryIssueInfo({}, { url: mock.url }),
      (error) => error.code === "COOKIE_REQUIRED",
    );
    assert.equal(called, false);
  } finally {
    mock.server.close();
    if (previous === undefined) {
      delete process.env.QTRADE_COOKIE;
    } else {
      process.env.QTRADE_COOKIE = previous;
    }
  }
});

test("query sends required headers and JSON body", async () => {
  const previous = process.env.QTRADE_COOKIE;
  process.env.QTRADE_COOKIE = "dummy-test-cookie";

  let received;
  const mock = await startMockApi((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      received = {
        method: req.method,
        headers: req.headers,
        body: JSON.parse(Buffer.concat(chunks).toString("utf8")),
      };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ data: { list: [{ bondName: "示例债", term: "3Y" }] } }));
    });
  });

  try {
    const result = await queryIssueInfo(
      {
        pageNo: 3,
        pageSize: 10,
        beginDate: "2026-12-20",
        endDate: "2026-12-22",
        keyword: "示例",
      },
      { url: mock.url },
    );

    assert.equal(received.method, "POST");
    assert.equal(received.headers.accept, "application/json, text/plain, */*");
    assert.equal(received.headers["content-type"], "application/json");
    assert.equal(received.headers.cookie, "dummy-test-cookie");
    assert.equal(result.requestBody.pageNo, 3);
    assert.equal(result.requestBody.pageSize, 10);
    assert.deepEqual(result.requestBody.keywords, ["示例"]);
    assert.equal(result.ok, true);
    assert.deepEqual(extractRows(result.data), [{ bondName: "示例债", term: "3Y" }]);
    assert.equal(JSON.stringify(result).includes("dummy-test-cookie"), false);
  } finally {
    mock.server.close();
    if (previous === undefined) {
      delete process.env.QTRADE_COOKIE;
    } else {
      process.env.QTRADE_COOKIE = previous;
    }
  }
});

test("request headers helper includes cookie only on the server request", () => {
  const headers = buildRequestHeaders("dummy-test-cookie");
  assert.deepEqual(headers, {
    accept: "application/json, text/plain, */*",
    "content-type": "application/json",
    cookie: "dummy-test-cookie",
  });
});

test("CLI exits when cookie is missing", async () => {
  const child = spawn(process.execPath, ["src/cli.js"], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, QTRADE_COOKIE: "" },
  });

  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString("utf8");
  });
  const [code] = await once(child, "exit");
  assert.equal(code, 1);
  assert.match(stderr, /QTRADE_COOKIE/);
});
