const form = document.getElementById("queryForm");
const banner = document.getElementById("cookieBanner");
const errorBox = document.getElementById("errorBox");
const summary = document.getElementById("summary");
const table = document.getElementById("resultTable");
const rawJson = document.getElementById("rawJson");
const submitBtn = document.getElementById("submitBtn");

function showBanner(message) {
  banner.textContent = message;
  banner.classList.remove("hidden");
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.textContent = "";
  errorBox.classList.add("hidden");
}

function cellValue(value) {
  if (value == null) {
    return "";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
}

function renderTable(rows) {
  const thead = table.querySelector("thead");
  const tbody = table.querySelector("tbody");
  thead.innerHTML = "";
  tbody.innerHTML = "";

  if (!rows.length) {
    table.classList.add("hidden");
    return;
  }

  const columns = [];
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!columns.includes(key)) {
        columns.push(key);
      }
    }
  }

  const headerRow = document.createElement("tr");
  for (const column of columns) {
    const th = document.createElement("th");
    th.textContent = column;
    headerRow.appendChild(th);
  }
  thead.appendChild(headerRow);

  for (const row of rows) {
    const tr = document.createElement("tr");
    for (const column of columns) {
      const td = document.createElement("td");
      td.textContent = cellValue(row[column]);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }

  table.classList.remove("hidden");
}

async function refreshStatus() {
  const response = await fetch("/api/status");
  const data = await response.json();
  if (!data.cookieConfigured) {
    showBanner("需要配置 QTRADE_COOKIE 后才能查询。请在环境变量或本地未提交的 .env 中设置。");
  } else {
    banner.classList.add("hidden");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();
  submitBtn.disabled = true;
  summary.textContent = "查询中…";
  renderTable([]);
  rawJson.textContent = "{}";

  const formData = new FormData(form);
  const payload = {
    beginDate: formData.get("beginDate"),
    endDate: formData.get("endDate"),
    pageNo: formData.get("pageNo"),
    pageSize: formData.get("pageSize"),
    keyword: formData.get("keyword"),
  };

  const extraText = String(formData.get("extra") || "").trim();
  if (extraText) {
    try {
      payload.extra = JSON.parse(extraText);
    } catch {
      showError("其他筛选必须是合法 JSON。");
      summary.textContent = "查询未完成。";
      renderTable([]);
      rawJson.textContent = "{}";
      submitBtn.disabled = false;
      return;
    }
  }

  try {
    const response = await fetch("/api/query", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    rawJson.textContent = JSON.stringify(data, null, 2);

    if (!response.ok) {
      showError(data.error || "查询失败");
      summary.textContent = "查询未完成。";
      renderTable([]);
      return;
    }

    const rows = Array.isArray(data.rows) ? data.rows : [];
    renderTable(rows);
    summary.textContent = `远程状态 ${data.status}，解析到 ${rows.length} 条记录。`;
  } catch (error) {
    showError(error.message || "查询失败");
    summary.textContent = "查询未完成。";
    renderTable([]);
  } finally {
    submitBtn.disabled = false;
  }
});

refreshStatus().catch(() => {
  showBanner("无法读取服务状态。");
});
