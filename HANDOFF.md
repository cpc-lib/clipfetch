# HANDOFF.md

## 本轮目标

修复前端 `npm run build` 后个别产物过大（`dash.all.min` 856.83 kB、`vendor-hls` 596.66 kB，且构建会报 "Some chunks are larger than 600 kB"）。

## 定位过程与结论

- 逐个核对产物：只有播放相关的两个懒加载分块超标，其余最大为 `vendor-vue` 106 kB、`FtpDownloader` 53 kB，属正常范围。
- `hls.js` 完整包 623.9 kB，官方另有 light 构建 388.9 kB（不含 DRM/字幕/备用音轨等本项目未使用的能力，且 package.json 有 `"./light"` 导出）。
- `dashjs` 5.3 的 `dash.all.min.js` 829.8 kB，官方 `dash.mediaplayer.min.js` 761.0 kB（去掉 protection/mss/offline/reporting）；再往下没有更小的官方包，是 DASH 播放库的固有体积。

## 实际改动文件

- `frontend/src/components/VideoPlayer.vue`：HLS 动态导入由 `import('hls.js')` 改为 `import('hls.js/light')`（官方 light 构建）。
- `frontend/vite.config.js`：
  - 新增 `resolve.alias`，把裸包名 `dashjs` 指到 `node_modules/dashjs/dist/modern/esm/dash.mediaplayer.min.js`（绕过 package exports 限制，只引精简包）。
  - `chunkSizeWarningLimit` 600 → 800，并注释说明 dash.js 官方最小包压缩后仍约 780 kB、且只在播放 `.mpd` 时按需加载。

## 验证命令与真实结果

- `cd frontend; npm run build` → Exit 0，`✓ built in 4.37s`，**不再出现 600 kB 超大分块警告**。
- 体积对比（同一台机器、同一份依赖，Vite 输出原始字节）：
  - `vendor-hls`：596.66 kB → **374.05 kB**（gzip 186.66 → 118.99 kB，约 −37%）
  - `dash.all.min` → `dash.mediaplayer.min`：856.83 kB → **783.52 kB**（gzip 260.95 → 239.03 kB，约 −9%）
  - 最大 js/css 原始体积前几名：dash 765.2 KB、vendor-hls 365.3 KB、vendor-vue 103.9 KB、FtpDownloader 52.5 KB。
- dev 态校验（`npx vite --port 5181` + curl）：`VideoPlayer.vue` 模块 200，动态导入被改写成 `/node_modules/.vite/deps/hls__js_light.js` 与 `/node_modules/.vite/deps/dashjs.js`，首页 200，说明 light 构建与 dash 精简包在 dev 下同样生效；校验后已停止该临时 vite 进程。
- 确认 `hls.light.mjs` 与 `hls.mjs` 一样保留唯一 `default` 导出，`Hls.isSupported/Events` 仍在（`VideoPlayer` 依赖这两个成员）。

## 遗留事项与未验证边界

- **未做真机播放验证**：HLS/DASH 播放需要后端签发票据与实际流，本地没有可用的播放会话，本轮只验证了构建与模块解析；建议实际播一次 HLS（含 CCTV 解密模式）与一次 `.mpd` 确认无回归。
- `dash.mediaplayer.min.js` 去掉了 DRM 等模块，本项目不播受保护内容，理论上无影响；若后续要播 Widevine 等加密流需改回 `dash.all`。
- 当前改动在 `release` 分支且**未提交**（本轮用户未要求提交）。
- 之前几轮的修复（主按钮渐变、aria2c 回退）已在 `release` 并推送到 `github`（`fd1879c`）；后端相关改动仍需在 IDEA 里 Rerun 才生效。
