# Xget 加速链接生成器（Cloudflare Workers）

把任意下载链接粘贴进来，立刻得到基于**你自己的 Xget 实例**的加速直链。
纯 Cloudflare Workers 部署：静态页面 + 一个 JSON 接口，无数据库、无构建步骤。

- 🔗 **自动识别平台**：GitHub / Hugging Face / npm / PyPI / Docker / Linux 镜像等 **84 个平台前缀**，规则与 [Xget](https://github.com/xixu-me/Xget) 的路由表保持一致
- 🌐 **加速域名由你指定**：页面里填写一次并保存，也可用环境变量给全站设默认值
- 📋 **批量处理**：一次粘贴多条链接，逐条显示结果、一键复制全部
- 🔁 **反向还原**：把加速链接还原成原始地址，方便核对
- 🌗 **深色 / 浅色**自适应，手机端单列布局
- 🧩 **可脚本化**：`/api/convert` 支持单条、数组、多行文本

![浅色界面](docs/preview-light.png)

<sub>深色模式：</sub>

![深色界面](docs/preview-dark.png)

## 部署：三种方式，任选一种

前提：一个 Cloudflare 账号（免费，不用信用卡），以及已经部署好的 Xget 域名（例如 `xget.example.com`）。
Workers 跑在 Cloudflare 的边缘节点上，**不需要你自己的服务器**，也不需要电脑一直开着。

### 方式 A：只在 Cloudflare 网页上点（不装任何软件，推荐）

仓库里已经生成好单文件版本 [dist/worker.single.js](dist/worker.single.js)：页面、样式、转换逻辑、JSON 接口全在一个文件里，零依赖、无需构建。

1. 用文本编辑器打开 `dist/worker.single.js`，全选复制（80 KB 纯文本，不需要“运行”它）
2. 登录控制台 → **Workers & Pages** → **Create** → **Workers** → **Start with Hello World** → 起名（如 `xget-link`）→ **Deploy**
3. 点 **Edit code**（`</>` 图标）→ 编辑器里全选删除 → 粘贴刚才复制的内容 → **Deploy**
4. 首次部署会要求设置 `workers.dev` 子域，按提示选一个；完成后访问 `https://xget-link.<你的子域>.workers.dev`
5. 页面里填你的 Xget 域名 → 保存，开始用

> 免费版额度：每天 10 万次请求、单次 10 ms CPU，本工具只做字符串拼接，完全够用；单脚本上限 1 MB，当前约 80 KB。

改过 `public/` 里的源码后，重新生成再粘贴一次（需要一次 Node.js；不装就一直用仓库里现成的文件）：

```bash
npm run build
```

### 方式 B：命令行 wrangler（适合反复迭代）

```bash
cd xget-accelerator
npm install          # 只装 wrangler 一个开发依赖
npx wrangler login
npx wrangler deploy
```

没有构建步骤，部署产物就是 `public/` + `src/index.js`。终端会直接打印
`https://xget-link.<你的子域>.workers.dev`，打开即可使用。

### 方式 C：GitHub 连 Cloudflare 自动部署

**C-1 把项目传到 GitHub（全程网页，不用命令行）**

1. 登录 GitHub → 右上 **+** → **New repository** → 仓库名如 `xget-link` → 选 Public 或 Private →
   **不要**勾 “Add a README file”（项目里已有）→ **Create repository**
2. 新仓库页面点 **uploading an existing file**（或 **Add file → Upload files**）
3. 在 Finder 里打开本项目的 `xget-accelerator` 文件夹，`⌘A` 全选**里面的内容**（`public`、`src`、`scripts`、`test`、`docs`、`dist`、`package.json`、`wrangler.jsonc`、`README.md`、`LICENSE`），
   拖进网页的上传框。注意拖的是**内容**而不是文件夹本身，否则仓库里会多一层 `xget-accelerator/`
4. 按 `⌘⇧.` 显示隐藏文件，把 `.gitignore` 也拖进去（漏了不影响运行）
5. 页面底部 **Commit changes** 提交
6. 回到仓库首页确认根目录能看到 `wrangler.jsonc`、`package.json`、`public/`、`src/` —— 层级对了才能部署

> 网页上传限制：单次 100 个文件、单文件 25 MB；本项目 20 个文件、共 676 KB，没问题。

**C-2 在 Cloudflare 连接仓库**

控制台 **Workers & Pages** → **Create** → **Connect to Git** → 授权 GitHub 并选择仓库 →
构建命令 `npm install`、部署命令 `npx wrangler deploy` → **Deploy**。
之后每次 push（或网页上改文件）都会自动重新部署，本地什么都不用装。
私有仓库也可以，授权时勾选该仓库即可。

> 想用命令行推送也可以：`git init && git add . && git commit -m "init"`，再
> `git remote add origin https://github.com/<用户名>/xget-link.git`、`git push -u origin main`。
> GitHub 不接受账号密码，密码处要填 [Personal Access Token](https://github.com/settings/tokens)（勾 `repo` 权限）。

### 让全站默认使用某个域名（可选）

编辑 `wrangler.jsonc`：

```jsonc
"vars": {
  "XGET_DOMAIN": "xget.example.com"
}
```

或临时覆盖：`npx wrangler deploy --var XGET_DOMAIN:xget.example.com`。
用方式 A 部署时改不了 `wrangler.jsonc`，直接在 Worker 的 **Settings → Variables and Secrets** 里加一个文本变量 `XGET_DOMAIN`，保存后重新 Deploy 即可。
页面里手填的域名优先级高于默认值。

### 绑定自己的域名（可选）

Cloudflare 控制台 → Workers 和 Pages → `xget-link` → 设置 → 域和路由 → 添加自定义域。
自定义域根路径就是本页面，`/api/*` 由 Worker 处理。

### 本地调试（可选）

```bash
npm run dev                      # wrangler dev，最接近线上
node scripts/preview.mjs         # 零依赖预览（直接跑 src/index.js）
node scripts/preview-standalone.mjs   # 预览 dist/worker.single.js
PORT=3000 XGET_DOMAIN=xget.example.com node scripts/preview.mjs
```


## 使用方式

1. 填加速域名并保存（例如 `xget.example.com`，会自动补 `https://`）
2. 粘贴一条或多条链接，每行一条
3. 点「生成加速链接」（快捷键 `⌘/Ctrl + Enter`），逐条复制或「全部复制」

平台默认自动识别；遇到不认识的域名（比如自建镜像站）可以手动指定平台，只做前缀替换。

## 转换规则

加速链接 = `https://你的域名` + `/平台前缀` + `原始路径（含查询参数）`。
平台前缀就是 Xget 的平台键，第一个 `-` 换成 `/`（`cr-docker` → `/cr/docker`，`pypi-files` → `/pypi/files`）。

| 原始链接 | 加速链接 |
| --- | --- |
| `https://github.com/o/r/releases/download/v1.0.0/app.zip` | `https://你的域名/gh/o/r/releases/download/v1.0.0/app.zip` |
| `https://github.com/o/r/archive/refs/heads/main.zip` | `https://你的域名/gh/o/r/archive/refs/heads/main.zip` |
| `https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/resolve/main/config.json` | `https://你的域名/hf/Qwen/Qwen2.5-7B-Instruct/resolve/main/config.json` |
| `https://registry.npmjs.org/react/-/react-19.0.0.tgz` | `https://你的域名/npm/react/-/react-19.0.0.tgz` |
| `https://pypi.org/simple/requests/` | `https://你的域名/pypi/simple/requests/` |
| `https://files.pythonhosted.org/packages/.../x.tar.gz` | `https://你的域名/pypi/files/packages/.../x.tar.gz` |
| `https://registry-1.docker.io/v2/library/nginx/manifests/latest` | `https://你的域名/cr/docker/v2/library/nginx/manifests/latest` |
| `https://ghcr.io/v2/homebrew/core/wget/manifests/latest` | `https://你的域名/cr/ghcr/v2/homebrew/core/wget/manifests/latest` |
| `https://formulae.brew.sh/api/cask.json` | `https://你的域名/homebrew/api/cask.json` |
| `https://api.openai.com/v1/chat/completions` | `https://你的域名/ip/openai/v1/chat/completions` |
| `https://deb.debian.org/debian/dists/bookworm/Release` | `https://你的域名/debian/dists/bookworm/Release` |

几个特殊点：

- **带基础路径的平台**（`homebrew` 指向 `github.com/Homebrew`、`homebrew-api` 指向 `formulae.brew.sh/api`）会先摘掉基础路径再拼前缀
- **共享域名**（`ghcr.io` 同时属于 `cr-ghcr` 与 `homebrew-bottles`）按路径判断：`/v2/...` 归容器仓库，其余按优先顺序取第一个，并在结果里提示其他可能性
- 查询参数（`?download=1` 之类）原样保留，URL 片段（`#...`）会被丢弃

完整前缀表在 [public/xget-core.js](public/xget-core.js) 的 `PLATFORM_CATALOG`，与 Xget 的 `src/config/platform-catalog.js` 对齐；Xget 新增平台时，在这里补一行即可。

## HTTP 接口

所有接口都允许跨域（`Access-Control-Allow-Origin: *`），方便脚本或浏览器扩展直接调用。

### `POST /api/convert`

```bash
curl -s https://你的域名/api/convert -H 'content-type: application/json' -d '{"domain":"xget.example.com","url":"https://github.com/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz"}'
```

请求字段：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `domain` | string | 加速域名，可省略（回退到环境变量 `XGET_DOMAIN`） |
| `url` | string | 单条链接 |
| `urls` | string[] | 多条链接，最多 200 条 |
| `text` | string | 多行文本，自动抽取其中的链接 |
| `platform` | string | 可选，强制指定平台键（如 `gh`、`cr-docker`），默认 `auto` |

返回（节选）：

```json
{
  "ok": true,
  "domain": "https://xget.example.com",
  "count": 1,
  "succeeded": 1,
  "results": [
    {
      "ok": true,
      "input": "https://github.com/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz",
      "output": "https://xget.example.com/gh/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz",
      "platform": "gh",
      "platformLabel": "GitHub",
      "prefix": "/gh"
    }
  ]
}
```

单条失败不影响整批，失败项带 `code` 与 `message`：
`invalid-url`、`unsupported-protocol`、`unknown-platform`、`path-mismatch`、`already-accelerated`、`invalid-domain`。

### 其他接口

| 接口 | 说明 |
| --- | --- |
| `GET /api/config` | 默认域名、站点标题、版本 |
| `GET /api/platforms` | 平台分组、前缀、上游地址 |
| `GET /api/health` | 健康检查 |
| `POST /api/reverse` | `{ domain, url }` → 还原原始链接 |

## 目录结构

```
xget-accelerator/
├── public/                 # 静态资源（Workers Assets 直接托管）
│   ├── index.html
│   ├── styles.css
│   ├── app.js              # 页面逻辑
│   └── xget-core.js        # 平台表 + 转换/还原核心（Worker 与浏览器共用）
├── src/index.js            # Worker 入口：/api/* + 静态资源兜底
├── scripts/preview.mjs     # 零依赖本地预览
├── test/                   # node --test 单元测试
├── wrangler.jsonc
└── package.json
```

## 测试

```bash
npm test
```

覆盖：前缀生成、各平台识别、基础路径摘除、容器仓库优先级、域名归一化、反向还原、批量解析、接口 400/404/CORS。

## 常见问题

**生成的链接打不开 / 403？**
本页面只做字符串转换，不代理流量。打不开通常是 Xget 侧的问题：域名写错、该平台未启用（Xget 需配置允许的平台）、文件被删除，或你的实例启用了 Cloudflare Access 等访问控制。

**给 Xget 加了访问控制后，页面还能用吗？**
能，页面本身在另一个域名上；但点击下载时浏览器要直接请求 Xget 域名，需要你的访问控制放行（例如通过 Cookie / Service Token）。

**能部署在子路径（`/xget/`）下吗？**
Xget 的加速链接固定在域名根路径，所以本工具也按根路径生成，不支持子路径部署。

**接口会被人滥用吗？**
接口只做 URL 拼接，不产生上游流量；如需限制，可用 Cloudflare WAF / Rate limiting 规则限制 `/api/*`，或把整站放到 Access 后面。

**平台表过期了怎么办？**
对照 Xget 的 [platform-catalog.js](https://github.com/xixu-me/Xget/blob/main/src/config/platform-catalog.js) 更新 `public/xget-core.js` 里的 `PLATFORM_CATALOG`，并跑一遍 `npm test`。

## 许可与致谢

本项目的平台前缀映射表来自 [Xget](https://github.com/xixu-me/Xget)（AGPL-3.0）的公开路由配置，转换逻辑按其规则重新实现；代码以 MIT 许可发布，见 [LICENSE](LICENSE)。
