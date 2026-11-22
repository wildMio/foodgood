// 以 firebase.json 的設定模擬 Firebase Hosting 提供 dist（cleanUrls、trailingSlash、404.html、headers），
// 讓 E2E 測試驗證的是實際部署行為，而非 ng serve 的開發伺服器。
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";

const root = "dist/foodgood/browser";
const port = Number(process.env.PORT ?? 4300);
const { hosting } = JSON.parse(readFileSync("firebase.json", "utf8"));
const config = hosting[0];

if (!existsSync(join(root, "index.html"))) {
  console.error("找不到 dist，請先執行 npm run build");
  process.exit(1);
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
};

/** Firebase 的 glob（**、*、@(a|b)）轉為正規表達式 */
const globToRegExp = (glob) =>
  new RegExp(
    "^" +
      glob
        .replace(/[.+^${}()[\]\\]/g, (c) =>
          c === "(" || c === ")" ? c : `\\${c}`
        )
        .replace(/@\(([^)]*)\)/g, "(?:$1)")
        .replace(/\*\*\//g, "(?:.*/)?")
        .replace(/\*\*/g, ".*")
        .replace(/(?<!\.)\*/g, "[^/]*") +
      "$"
  );

const headerRules = config.headers.map((rule) => ({
  test: rule.regex ? new RegExp(rule.regex) : globToRegExp(rule.source),
  headers: rule.headers,
}));

const resolveFile = (pathname) => {
  const candidates = [
    pathname,
    `${pathname}.html`,
    join(pathname, "index.html"),
  ];
  for (const candidate of candidates) {
    const file = join(root, normalize(candidate));
    if (!file.startsWith(root)) return null;
    if (existsSync(file) && statSync(file).isFile()) return file;
  }
  return null;
};

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");

  if (
    config.trailingSlash === false &&
    pathname.length > 1 &&
    pathname.endsWith("/")
  ) {
    res.writeHead(301, { Location: pathname.slice(0, -1) }).end();
    return;
  }
  if (
    config.cleanUrls &&
    pathname.endsWith(".html") &&
    pathname !== "/404.html"
  ) {
    res
      .writeHead(301, {
        Location: pathname.replace(/(\/index)?\.html$/, "") || "/",
      })
      .end();
    return;
  }

  const file = resolveFile(pathname);
  const status = file ? 200 : 404;
  const served = file ?? join(root, "404.html");
  const headers = {
    "Content-Type": types[extname(served)] ?? "application/octet-stream",
  };
  for (const rule of headerRules) {
    if (rule.test.test(pathname)) {
      for (const { key, value } of rule.headers) headers[key] = value;
    }
  }
  res.writeHead(status, headers).end(readFileSync(served));
}).listen(port, () =>
  console.log(`Serving ${root} at http://localhost:${port}`)
);
