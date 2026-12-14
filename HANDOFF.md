# HANDOFF.md

## 本轮目标

提交并推送本地变动到 `origin/main`：`frontend/nginx.conf` 改为生产实际使用的部署配置，并删除 `frontend/nginx-product.conf`。

## 当前分支状态

- `main`：含 axios 移除（`0776235`）、nginx 预压缩（`246be8e`）、新增 Windows 版 nginx.conf（`862b71b`）；本轮在其上继续提交。
- `release`：含 hls/dash 精简（`6181e90`）与 `frontend/nginx.conf`（`fed7fc6`），**没有** axios 移除提交 `0776235`。

## 实际改动文件

- `frontend/nginx.conf`：用户以生产环境实际配置整体替换了仓库内版本（与 `D:\apk\clipfetch\nginx\conf\nginx.conf` 一致），并在 http 段新增运行时 gzip：
  - `gzip on; gzip_vary on; gzip_min_length 1024; gzip_comp_level 6; gzip_proxied any;`
  - `gzip_types text/plain text/css text/javascript application/javascript application/x-javascript application/json application/xml image/svg+xml font/woff font/woff2;`
  - 其余为部署实况：`root ../dist`、`/api/` 与 `/ws` 反代到 `127.0.0.1:8081`、超时 3600s、`proxy_buffering off`、静态资源 30d 缓存、SPA 回退、50x 页。
- `frontend/nginx-product.conf`：**被删除**（原 Docker 镜像用配置片段）。

## 验证与真实结果

- `nginx -t`（部署自带 `D:\apk\clipfetch\nginx\nginx.exe` 1.30.5，临时前缀 + 真实 `mime.types`）→ **syntax is ok / test is successful**（Exit 0），说明替换后的配置语法有效。
- 未启动服务实测 gzip 效果：新配置用的是运行时压缩（`gzip on`），未启用 `gzip_static`，因此构建产物里已有的 `.gz` 副本不会被命中；如需省 CPU 可再加一行 `gzip_static on;`。
- **未验证但已知受影响**：删除 `nginx-product.conf` 后，`frontend/Dockerfile` 第 12 行 `COPY frontend/nginx-product.conf /etc/nginx/conf.d/default.conf` 会失败，`docker-compose-product.yml` 的 `frontend` 服务（第 175-178 行 build 该 Dockerfile）无法构建。当前 Windows 打包部署不受影响。

## 遗留事项与下一步

- 需要用户决策 Docker 路线：① 保留 Docker → 恢复 `frontend/nginx-product.conf`（内容可从 `862b71b` 取回）；② 放弃 Docker → 同步清理 `frontend/Dockerfile` 的 COPY 行与 `docker-compose-product.yml` 的 frontend 服务；③ 另建一份容器专用 conf（root `/usr/share/nginx/html`、upstream `backend:8082`）供 Dockerfile 使用。
- 部署目录 `D:\apk\clipfetch\nginx\conf\nginx.conf` 与仓库版本当前一致，但**尚未** reload；`D:\apk\clipfetch\dist` 仍是旧构建，需重新 `npm run build` + 拷贝。
- 建议在 `frontend/nginx.conf` 的 gzip 段补 `gzip_static on;`（构建产物已有 `.gz`，实测 4200→71 字节命中），本轮未擅自改动用户配置。
- 早前遗留：axios→XHR 请求层未实测 blob 下载 / FTP 上传进度 / 401 自动刷新；后端错误账号登录返回 500 + text/plain 空 body 待排查；dev 服务仍在 5173 运行。
