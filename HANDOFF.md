# HANDOFF.md

## 本轮目标

回答「构建产物还能进一步压缩吗」，并落实其中真正有收益的一项。

## 结论：构建侧已接近下限

- `dash.mediaplayer.min` 783.52 kB / gzip 239.03 / br 197.55：dash.js 官方最小包（已去掉 protection/mss/offline/reporting），且只在 `VideoPlayer` 的 `mode === 'dash'`（NetMirror `.mpd`）时动态加载；要再小只能换方案（后端 DASH→HLS 转封装或换播放内核），不是打包配置能解决的。
- `vendor-hls` 374.05 kB / gzip 118.99：已是 hls.js light 构建。
- `vendor-vue` 106.43 kB / gzip 41.45：Vue 3 + vue-router 运行时，框架固有体积。
- 其余均为路由级懒加载分块，最大 `FtpDownloader` 53.71 kB；首屏只加载 `index` 22.09 + `vendor-vue` 106.43 + `VideoView` 32.11 + `app` 0.77 + css 40.11 ≈ 201 kB（gzip 约 68 kB）。
- 微调项（terser 替代 esbuild 约 1–3%、drop console、只输出 .br 或只输出 .gz）收益很小，本轮未做。

## 真正的大头：传输层没有压缩（本轮已修一部分）

- `dist` 每个资源都产出 `.gz`（已核对 `vendor-vue-*.js.gz` magic = 31,139，合法 gzip）和 `.br`，但部署的 nginx 完全没有启用预压缩，客户端一直在下载原始字节（dash 每次播放 783 kB 而不是 239 kB）。
- 已确认 `D:\apk\clipfetch\nginx\conf\nginx.conf`（部署用）没有任何 gzip/gzip_static/brotli 指令。

## 实际改动文件

- `frontend/nginx-product.conf`：在 server 段加入
  `gzip_static on; gzip on; gzip_comp_level 5; gzip_min_length 1024; gzip_proxied any; gzip_vary on;`
  `gzip_types text/plain text/css application/javascript application/json image/svg+xml;`
  （`gzip_static` 直接命中构建产物里的 `.gz`；video/mp4、m3u8 等流式响应不在 types 内，不会被压缩影响播放）。
- 新增 `frontend/nginx.conf`：Windows 打包部署用的完整配置（事件/http/server 全段），与 Docker 用的 `nginx-product.conf` 并存、互不替代（`frontend/Dockerfile` 仍 COPY `nginx-product.conf`）：
  - `gzip_static on;` + `gzip on;`（types 同上）；
  - `/api/` 反代（`proxy_buffering off`、`proxy_request_buffering off`、`client_max_body_size 0`、超时 3600s）、`/ws` WebSocket 升级、SPA 回退、50x 页；
  - `/assets/` 用单条 `Cache-Control: public, max-age=2592000, immutable`（改掉旧配置 `expires` + `add_header` 重复下发），`index.html` 为 `no-cache`；
  - 后端地址收敛为 `upstream clipfetch_backend { server 127.0.0.1:8082; }`，注释说明部署目录旧配置里写的是 8081，只需改这一处。

## 验证与真实结果

- 本轮仅改 nginx 配置，未触发前端构建；`frontend/dist` 保持上一轮产物（首屏 JS 约 160.6 kB / gzip 60.5 kB，`dash` 783.52 kB / gzip 239.03 kB）。
- 用部署自带 `D:\apk\clipfetch\nginx\nginx.exe`（nginx/1.30.5，`-V` 确认含 `--http_gzip_static_module`、无 brotli）在临时前缀 `%TEMP%\cfdeploy` 下实测 `frontend/nginx.conf`：
  - `nginx -t -p <prefix> -c conf/nginx.conf` → **syntax is ok / test is successful**（Exit 0）；
  - 真实启动后 `curl -H "Accept-Encoding: gzip" /assets/probe.js` → `200`、`Content-Encoding: gzip`、`Content-Length: 71`（原始 4200 字节），`Cache-Control: public, max-age=2592000, immutable` 只有一条；
  - `curl /index.html` → `Cache-Control: no-cache`；验证后已 `nginx -s stop`，端口 80 无监听、无进程残留。
- 未实测：真实 `dist` 下的压缩命中（探针文件替代）、`/api/` 与 `/ws` 反代（本机后端未运行）。

## 遗留事项与下一步

- 部署目录 `D:\apk\clipfetch\nginx\conf\nginx.conf` **未修改**（在仓库之外，需用户确认后再动），落地方式：拷 `frontend/nginx.conf` 覆盖 → 确认 upstream 端口（8082/8081）→ `nginx -t` → `nginx -s reload`。
- 部署目录 `D:\apk\clipfetch\dist` 仍是旧构建，需重新 `npm run build` 后拷贝，才能拿到本轮及前几轮（hls light / dash 精简 / axios 移除）的体积收益。
- 分支现状：`main` 有 axios 移除（`0776235`）与 `nginx-product.conf` 预压缩（`246be8e`）；`release` 有 hls/dash 精简（`6181e90`）与 `frontend/nginx.conf`（`fed7fc6`），但**没有** axios 移除。需要时把 `0776235` cherry-pick 到 `release`。
- 未实测路径：blob 下载、FTP 上传进度、401 自动刷新；另有既有后端问题——错误账号登录返回 500 + text/plain + 空 body，建议单独排查。
- 我启动的 dev 服务仍在 5173 运行。
