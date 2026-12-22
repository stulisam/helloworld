import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "./load-env.js";
import {
  extractRows,
  isCookieConfigured,
  queryIssueInfo,
} from "./query.js";

loadEnv();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "../public");
const port = Number.parseInt(process.env.PORT || "3000", 10);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        const error = new Error("请求体必须是 JSON。");
        error.status = 400;
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(req, res) {
  const url = new URL(req.url, "http://localhost");
  const relative = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(publicDir, relative));
  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET" && url.pathname === "/api/status") {
    sendJson(res, 200, { cookieConfigured: isCookieConfigured() });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/query") {
    try {
      const filters = await readBody(req);
      if (!isCookieConfigured()) {
        sendJson(res, 400, {
          error: "需要配置 QTRADE_COOKIE 后才能查询。请在环境变量或本地未提交的 .env 中设置。",
          code: "COOKIE_REQUIRED",
        });
        return;
      }

      const result = await queryIssueInfo(filters);
      sendJson(res, result.ok ? 200 : 502, {
        ok: result.ok,
        status: result.status,
        requestBody: result.requestBody,
        rows: extractRows(result.data),
        data: result.data,
        error: result.ok ? undefined : `远程接口返回 HTTP ${result.status}`,
      });
    } catch (error) {
      sendJson(res, error.status || 500, {
        error: error.message || "查询失败",
        code: error.code,
      });
    }
    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Query UI: http://127.0.0.1:${port}`);
  console.log(
    isCookieConfigured()
      ? "QTRADE_COOKIE is configured."
      : "QTRADE_COOKIE is missing; queries will be blocked.",
  );
});
