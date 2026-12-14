# HANDOFF.md

## 本轮目标

用户要求切换到本地 `main` 分支。已从 `release` 切换到 `main`，切换前工作区仅有一份未提交的 `release` 视角 `HANDOFF.md`（已 stash 暂存），切换后工作区干净，已用 `main` 视角重写本文件。

## 当前分支状态

- 当前检出分支：**`main`**，HEAD `6086532`（`chore(deploy): nginx.conf 采用生产实际配置并补充 gzip，移除 nginx-product.conf`），与 `origin/main`（`git@github.com:cpc-lib/clipfetch.git`）同步，工作区干净。
- `release`：HEAD `96145d3`，与 `github/release`（`git@github.com:henryjswift/clipfetch.git`）同步；有 hls/dash 精简（`6181e90`）、`frontend/nginx.conf` 补 gzip（`96145d3`）；**没有** axios 移除 `0776235`，也没有 `6086532`。

## 分支差异要点

- 两分支 `frontend/nginx.conf` 内容一致（同一 blob `130b625`）。
- `main` 独有：axios 移除（`0776235`，`frontend/src/api/request.js` 重写为原生 XHR）、删除 `frontend/nginx-product.conf`（`6086532`）。
- `release` 独有：`6181e90` hls/dash 精简（main 上为 `aa40cb2` 等对应提交，内容等价）。

## 遗留事项与下一步

1. **`main` 的 Docker 路线（最高优先级，main 阻断项）**：`frontend/nginx-product.conf` 已在 `6086532` 删除，但 `frontend/Dockerfile` 第 12 行仍 `COPY frontend/nginx-product.conf /etc/nginx/conf.d/default.conf`，`docker-compose-product.yml` 的 frontend 服务（build 该 Dockerfile）会构建失败。Windows 打包部署不受影响。三选一：
   - ① 恢复 `nginx-product.conf`（从 `862b71b` 取回）
   - ② 放弃 Docker，清理 Dockerfile 第 12 行 + compose 的 frontend 服务
   - ③ 另建容器专用 conf（root `/usr/share/nginx/html`、upstream `backend:8082`）供 Dockerfile 使用
2. **`release` 同步 axios 移除**：cherry-pick main 的 `0776235` 到 release（首屏 JS 少约 51 kB）。**不要 cherry-pick `6086532`**（它删 release 从没有的 `nginx-product.conf`，会冲突）。
3. **部署目录同步**：把仓库 `frontend/nginx.conf` 拷到 `D:\apk\clipfetch\nginx\conf\nginx.conf` → 确认反代端口（部署是 8081）→ `nginx -t` → `nginx -s reload`；并重新 `npm run build` 覆盖 `D:\apk\clipfetch\dist`（当前 dist 仍是 12-08 旧构建）。
4. **`frontend/nginx.conf` 加 `gzip_static on;`**（建议项）：构建产物已有 .gz 副本，可省 CPU。
5. **未测路径**：axios→XHR 替换后的 blob 下载（视频/字幕/FTP/ED2K 取文件）、FTP 上传进度、401 自动刷新重试。
6. **后端既有问题**：错误账号登录返回 `500 + text/plain + 空 body`（应返回 401/400 + JSON），待排查 `auth` 登录异常处理与 `GlobalExceptionHandler`。

## 运行中的进程

- 前端 dev 服务仍在 5173 运行（用户启动，未关）。
- 后端 8082 由用户在 IDEA 调试会话运行（classpath 指向 target/classes，改动后需 Rerun 才生效）。
