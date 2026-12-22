export const DEFAULT_API_URL =
  "https://test.qtrade.com.cn/qtrade_bond_secondary/api/bond_issue_independent/v2/get-issue-info";

export const DEFAULT_BODY = {
  pageNo: 1,
  pageSize: 50,
  sortType: "",
  sortField: "",
  guarantor: [],
  prov: [],
  city: [],
  region: [],
  industry1: [],
  industry2: [],
  beginDate: "2026-12-22",
  endDate: "2026-12-22",
  bidPriceFloorType: "",
  bidPriceCeilType: "",
  ofrPriceFloorType: "",
  ofrPriceCeilType: "",
  broker: [],
  quoteMode: [],
  businessStatus: [],
  bondMarkets: [],
  bondType: [],
  bondTypeNew: [],
  localDebtTypes: [],
  localDebtSpecialTypes: [],
  ncdSubjectRate: [],
  corpTypeCbirc: [],
  frequentlyUsed: [],
  issuingPeriod: [],
  issuingPeriodInputType: "",
  issuingPeriodCeil: "",
  issuingPeriodFloor: "",
  endDateStartDate: "",
  endDateEndDate: "",
  issuerTypeParams: [],
  subjectRate: [],
  cbrRating: [],
  antcpRating: [],
  debtRate: [],
  cbimpRating: [],
  issuerAttrs: [],
  investBond: [],
  bondDefaultTypes: [],
  perpetualOptions: [],
  subordinateOptions: [],
  rights: [],
  optionTypes: [],
  repaymentTypes: [],
  coupon: [],
  interest: [],
  guaranteedTypes: [],
  issueYear: [],
  dataSourceTypes: [],
  selfOperatorType: 0,
  keywords: [],
  keywordsBondInnerCodes: [],
  issueIndateType: "",
  replyType: "",
  commentType: "",
  downTransferStatus: "",
  specifyObject: [],
};

const REQUEST_HEADERS = {
  accept: "application/json, text/plain, */*",
  "content-type": "application/json",
};

export function isCookieConfigured() {
  return Boolean(readCookie());
}

export function readCookie() {
  const value = process.env.QTRADE_COOKIE;
  if (typeof value !== "string") {
    return "";
  }
  return value.trim();
}

export function cookieRequiredError() {
  const error = new Error("需要配置 QTRADE_COOKIE 后才能查询。请在环境变量或本地未提交的 .env 中设置。");
  error.code = "COOKIE_REQUIRED";
  error.status = 400;
  return error;
}

function toPositiveInt(value, fallback) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }
  return parsed;
}

function asDate(value, fallback) {
  if (typeof value !== "string") {
    return fallback;
  }
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : fallback;
}

function asKeywords(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value !== "string") {
    return [];
  }
  return value
    .split(/[,，\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function buildQueryBody(filters = {}) {
  const extra =
    filters.extra && typeof filters.extra === "object" && !Array.isArray(filters.extra)
      ? filters.extra
      : {};

  const body = {
    ...DEFAULT_BODY,
    ...extra,
  };

  if (filters.pageNo !== undefined) {
    body.pageNo = toPositiveInt(filters.pageNo, DEFAULT_BODY.pageNo);
  }
  if (filters.pageSize !== undefined) {
    body.pageSize = toPositiveInt(filters.pageSize, DEFAULT_BODY.pageSize);
  }
  if (filters.beginDate !== undefined) {
    body.beginDate = asDate(filters.beginDate, DEFAULT_BODY.beginDate);
  }
  if (filters.endDate !== undefined) {
    body.endDate = asDate(filters.endDate, DEFAULT_BODY.endDate);
  }
  if (filters.keyword !== undefined || filters.keywords !== undefined) {
    body.keywords = asKeywords(filters.keywords ?? filters.keyword);
  }

  return body;
}

export function buildRequestHeaders(cookie) {
  return {
    ...REQUEST_HEADERS,
    cookie,
  };
}

export function getApiUrl() {
  const override = process.env.QTRADE_API_URL;
  if (typeof override === "string" && override.trim()) {
    return override.trim();
  }
  return DEFAULT_API_URL;
}

export async function queryIssueInfo(filters = {}, options = {}) {
  const cookie = readCookie();
  if (!cookie) {
    throw cookieRequiredError();
  }

  const body = buildQueryBody(filters);
  const url = options.url || getApiUrl();
  const headers = buildRequestHeaders(cookie);

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
  } catch (cause) {
    const error = new Error("查询请求失败，无法连接远程接口。");
    error.code = "UPSTREAM_UNREACHABLE";
    error.status = 502;
    error.cause = cause;
    throw error;
  }

  const text = await response.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  return {
    ok: response.ok,
    status: response.status,
    requestBody: body,
    data,
  };
}

export function extractRows(payload) {
  if (Array.isArray(payload)) {
    return payload.filter((row) => row && typeof row === "object");
  }
  if (!payload || typeof payload !== "object") {
    return [];
  }

  const candidates = [
    payload.data,
    payload.list,
    payload.records,
    payload.rows,
    payload.result,
    payload.data?.list,
    payload.data?.records,
    payload.data?.rows,
    payload.data?.result,
    payload.data?.data,
    payload.result?.list,
    payload.result?.records,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter((row) => row && typeof row === "object");
    }
  }

  return [];
}
