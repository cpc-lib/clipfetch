# HANDOFF.md

## 本轮目标

为 ClipFetch 增加前端、后端和基础组件的生产 Compose 编排，整理 Linux 软件部署文档，评估最低成本云服务器，并按用户要求准备一次集中提交。

## 实际改动文件

- 新增 `docker-compose-product.yml`：编排 MySQL 8.4、Redis 7、Native v2 证书、C++ Worker、Java 后端和 Nginx 前端；默认前端端口 8082 之外的 Web 入口为 8088，后端容器端口仍为 8082。
- 新增 `backend/Dockerfile`：Maven 多模块构建，JRE 21 运行镜像，安装 FFmpeg、aria2、yt-dlp、Deno、Node.js 和 tini。
- 新增 `frontend/Dockerfile`：Node 20 构建 Vue SPA，Nginx Alpine 托管。
- 新增 `frontend/nginx-product.conf`：同源反代 `/api`、`/ws`，SPA 回退、静态缓存、长超时与流式响应配置。
- 新增 `.dockerignore`：排除环境密钥、构建产物、下载数据、日志、证书和 sidecar 登录态等构建上下文内容。
- 新增 `deploy/README.md`：Linux 软件版本和下载地址、Compose 与手工安装步骤、工具路径、Nginx 调整、验证命令与部署边界。
- 更新 `HANDOFF.md`：记录本轮改动、验证和服务器评估。
- `deploy/README.md` 受 `.gitignore` 的 `deploy/` 规则影响，提交时只显式加入该文档，不加入同目录的 Windows 二进制和运行环境。

## 验证命令与真实结果

- `docker compose -f docker-compose-product.yml config -q` -> Exit Code 0，配置语法与服务依赖通过 Compose 解析校验。
- 逐文件读取 Compose、两个 Dockerfile、Nginx 配置和 `.dockerignore`，确认待提交内容不包含 `.env` 真实值、cookies 或用户登录态。
- `deploy/README.md` 首三字节不是 BOM，`Format-Hex` 检查通过；`git diff --check -- deploy/README.md` -> Exit Code 0。
- 本轮没有执行 `docker compose up -d --build`，因此镜像构建、容器健康状态和端到端功能均未验证。
- 本轮没有因新增部署文件而重复执行 Maven 或前端本地构建；不能据此宣称生产就绪。

## 最低成本服务器评估

- 截图中的 35/40 元档分别只有 0.5/1 GiB 内存，无法运行当前全栈。
- 45 元的 2 vCPU、2 GiB 档只适合裁剪服务后的实验部署，不推荐当前 Compose 原样运行。
- 最低推荐为 70 元/月的 2 vCPU、4 GiB、50 GiB，首次构建建议配置约 4 GiB swap 降低 OOM 概率。
- 220 元/月的 4 vCPU、8 GiB 档适合多人并发和频繁构建，不是个人轻量部署的最低成本选择。
- 50 GiB 系统盘不应视为媒体库容量；200 Mbps 为峰值带宽，实际流量与限速规则以购买页为准。

## 遗留事项与未验证边界

- 完整生产镜像尚未构建，首次部署必须检查 `docker compose ... ps` 和容器日志。
- 纯容器部署不包含依赖系统 Chrome 与扫码登录的 QQ音乐、酷狗、腾讯、酷播等 sidecar。
- qBittorrent v0、aMule 和 FTP 默认关闭，需要时应单独部署对应服务并调整配置。
- FFmpeg Linux 下载地址为 BtbN 最新静态构建，不保证与 Windows 随包快照一致；aria2 的 apt 版本不保证严格为 1.37.0。
- 本次仅按用户要求创建本地提交，不推送远端。
