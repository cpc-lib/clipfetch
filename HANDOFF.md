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

## 验证与真实结果

- 本轮仅改 nginx 配置，未触发前端构建；`frontend/dist` 保持上一轮产物（首屏 JS 约 160.6 kB / gzip 60.5 kB，`dash` 783.52 kB / gzip 239.03 kB）。
- **压缩效果未能实测**：`Get-NetTCPConnection -LocalPort 80` 无监听、`Get-Process nginx` 为空，本机 nginx 未运行，`curl -I http://localhost/` 返回连接被拒（exit 7）。
- 预期的传输体积（gzip 预压缩命中后）：dash 783→239 kB、vendor-hls 374→119 kB、vendor-vue 106→41 kB、`index` 22→7 kB，首屏 JS 传输约 68 kB（用 brotli 可到约 60 kB，但 Windows 版 nginx 无 brotli 模块，`.br` 目前是死文件）。

## 遗留事项与下一步

- 部署目录 `D:\apk\clipfetch\nginx\conf\nginx.conf` **未修改**（在仓库之外，需用户确认后再动）+ 需 `nginx -s reload`；同样要补 `gzip_static on;`（放 http 或 server 段均可）。
- 部署目录 `D:\apk\clipfetch\dist` 仍是 12-08 的旧构建，需重新 `npm run build` 后拷贝，才能拿到本轮及前几轮（hls light / dash 精简 / axios 移除）的体积收益。
- 上一轮「axios → 原生 XHR 请求层」的改动（`request.js`、`vite.config.js`、`package.json`、`package-lock.json`）仍在 `main` 工作区未提交，也未同步到 `release` 分支。
- 未实测路径：blob 下载、FTP 上传进度、401 自动刷新；另有既有后端问题——错误账号登录返回 500 + text/plain + 空 body，建议单独排查。
- 我启动的 dev 服务仍在 5173 运行。
