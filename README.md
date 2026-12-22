# helloworld

for arik test project

## 债券发行信息查询

本机查询页和命令行会把请求转发到：

`POST https://test.qtrade.com.cn/qtrade_bond_secondary/api/bond_issue_independent/v2/get-issue-info`

Cookie 只从运行时环境变量 `QTRADE_COOKIE` 或本地未提交的 `.env` 读取，不会发给浏览器。

### 配置

```bash
cp .env.example .env
```

在 `.env` 中填写 `QTRADE_COOKIE`。不要把真实 Cookie 提交到 git。

### 启动页面

```bash
npm start
```

打开 http://127.0.0.1:3000 ，可改日期范围、页码、每页条数和关键词后查询。

### 命令行

```bash
npm run query -- --beginDate 2026-12-22 --endDate 2026-12-22 --pageNo 1 --pageSize 50 --keyword 国债
```

未配置 `QTRADE_COOKIE` 时，页面和命令行都会提示需要 Cookie，并且不会请求远程接口。

### 测试

```bash
npm test
```
