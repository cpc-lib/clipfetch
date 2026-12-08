# HANDOFF.md

## 本轮目标

彻底清理仓库中关于 Viu（`viu.com`）的全部残留代码、sidecar 脚本、配置、前端入口、文档与计划文件。

## 实际改动文件

### 删除文件（4 个 + 空目录）
- `backend/src/main/java/cc/ivera/parser/application/parser/video/ViuParser.java`
- `backend/src/main/java/cc/ivera/parser/infrastructure/sidecar/ViuBrowserSidecar.java`
- `backend/src/main/resources/viu/viu_sidecar.py`（及空目录 `backend/src/main/resources/viu/`）
- `docs/superpowers/plans/2026-11-26-viu-parser-plan.md`

### 修改文件（15 个）
- 后端：
  - `backend/src/main/java/cc/ivera/parser/domain/Platform.java`：移除 `VIU` 枚举及 `viu.com` 域名识别
  - `backend/src/main/java/cc/ivera/cookie/application/CookieService.java`：移除 `Platform.VIU` 支持与域名匹配
  - `backend/src/main/java/cc/ivera/parser/application/DownloadService.java`：清理注释中的 Viu 说明
  - `backend/src/main/java/cc/ivera/parser/application/PlaybackSourceService.java`：移除 `viuParser` 注入与在线播放分支
  - `backend/src/main/java/cc/ivera/parser/interfaces/DownloadController.java`：移除 `viuParser` 注入、下载分支与字幕下载分支
  - `backend/src/main/java/cc/ivera/parser/interfaces/LoginController.java`：移除 `viuBrowserSidecar`、`parserRegistry` 及 `/viu/login`、`/viu/logout` 接口
  - `backend/src/main/java/cc/ivera/parser/interfaces/ParseController.java`：移除 `viuParser` 注入与直链拒绝分支
- 前端：
  - `frontend/src/api/video.js`：移除 `viuLogin`、`viuLogout`
  - `frontend/src/components/CookieModal.vue`：移除 Viu 登录/清除登录态按钮、状态与提示文案
- 配置与文档：
  - `backend/src/main/resources/application.yml`：移除 `app.viu-sidecar` 配置段
  - `.env.example`、`.env`、`backend/.env`：三处同步移除 `VIU_SIDECAR_PORT`、`VIU_PROFILE_DIR` 及注释
  - `.gitignore`：移除 `viu-profile/`
  - `README.md`：移除 Viu 功能特性与工具对应表说明

## 验证命令与真实结果

- 全仓检索残留：`git -C d:\release\clipfetch grep -in "viu"` -> `GREP EXIT: 1`（0 命中）
- 三处 `.env` 键集合一致性校验（不打印值）：`.env.example == .env == backend/.env` -> `ENV KEYS EQUAL: True count: 226`
- 后端编译：`cd d:\release\clipfetch\backend; mvn -q clean compile -DskipTests` -> `MVN EXIT: 0`
- 前端构建：`cd d:\release\clipfetch\frontend; npm run build` -> `NPM EXIT: 0`
- 格式与编码校验：`git diff --check` -> `EXIT: 0`，所有改动文件均确认无 UTF-8 BOM。

## 遗留事项与未验证边界

- 若本机存在历史 `D:/data/viu-profile` 目录或数据库中历史 `user_cookie` 表的 `platform='viu'` 记录，属于本地运行态数据，未自动删除。
- 8082 端口正在用户 IDEA Debug 会话中运行，需重启后端使改动生效。
- 本轮未创建 git commit（待用户确认后提交）。
