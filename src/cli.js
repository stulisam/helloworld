#!/usr/bin/env node
import { loadEnv } from "./load-env.js";
import { extractRows, isCookieConfigured, queryIssueInfo } from "./query.js";

loadEnv();

function parseArgs(argv) {
  const filters = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--beginDate" && next) {
      filters.beginDate = next;
      i += 1;
    } else if (arg === "--endDate" && next) {
      filters.endDate = next;
      i += 1;
    } else if (arg === "--pageNo" && next) {
      filters.pageNo = next;
      i += 1;
    } else if (arg === "--pageSize" && next) {
      filters.pageSize = next;
      i += 1;
    } else if ((arg === "--keyword" || arg === "--keywords") && next) {
      filters.keyword = next;
      i += 1;
    } else if (arg === "--filters" && next) {
      filters.extra = JSON.parse(next);
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      filters.help = true;
    }
  }
  return filters;
}

function printHelp() {
  console.log(`用法:
  node src/cli.js [--beginDate YYYY-MM-DD] [--endDate YYYY-MM-DD] [--pageNo N] [--pageSize N] [--keyword TEXT] [--filters JSON]

需要环境变量 QTRADE_COOKIE，或本地未提交的 .env。`);
}

const filters = parseArgs(process.argv.slice(2));
if (filters.help) {
  printHelp();
  process.exit(0);
}

if (!isCookieConfigured()) {
  console.error("需要配置 QTRADE_COOKIE 后才能查询。请在环境变量或本地未提交的 .env 中设置。");
  process.exit(1);
}

try {
  const result = await queryIssueInfo(filters);
  const rows = extractRows(result.data);
  console.log(
    JSON.stringify(
      {
        ok: result.ok,
        status: result.status,
        requestBody: result.requestBody,
        rowCount: rows.length,
        data: result.data,
      },
      null,
      2,
    ),
  );
  process.exit(result.ok ? 0 : 1);
} catch (error) {
  console.error(error.message || "查询失败");
  process.exit(1);
}
