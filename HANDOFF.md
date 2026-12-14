# HANDOFF.md

## 本轮目标

修复服务端下载 YouTube 时 yt-dlp 报 `ERROR: aria2c exited with code 1`、整次下载失败的问题（上一轮已完成主按钮 `.btn-primary` 白字不可见的修复，见文末「上一轮」）。

## 定位过程与结论

- 失败链路：`DownloadService.downloadVideoToFile` → `YtDlpService.buildDownloadCmd` 默认挂 aria2c 多连接（`-x 16 -s 16 -k 8M`），aria2c 非 0 退出时 yt-dlp 只抛 `ERROR: aria2c exited with code N`，整次下载直接失败。
- 该问题无法在本机完整复现：无 cookie 时 YouTube 直接返回 bot 校验，无法拿到用户那次真实的 googlevideo 直链。
- 用「真实 aria2c + 非法参数」构造同类失败做了对照实验，确认了两点事实：
  1. aria2c 失败时 yt-dlp 的报错签名就是 `ERROR: aria2c exited with code N`（实验里是 28），退出码 1；
  2. 在命令末尾追加 `--downloader native` 能覆盖前面的 `--downloader <aria2c 全路径>`，同一条链接改用 yt-dlp 原生下载器后成功（exit 0），说明兜底重试方案可行。

## 实际改动文件

- `backend/.../parser/application/DownloadService.java`
  - 抽出 `runYtdlpDownload`（一次子进程执行 + stderr 汇总）、`cleanupPartialMedia`（清掉 `--no-part` 留下的半成品，避免重试时被当成已下载而拼出残缺视频）、`abbrev`（截断日志）。
  - `downloadVideoToFile`：首次失败且配置了 aria2c 时，清理半成品并用 `--downloader native` 重试一次，仍失败才走原有后处理兜底/报错；cookie 临时文件的删除移入 `finally`，覆盖重试与异常路径。
- `backend/.../parser/infrastructure/service/YtDlpService.java`
  - 新增 `externalDownloaderEnabled()`（aria2c 是否可解析到），供上述重试判断。

## 验证命令与真实结果

- `cd backend; mvn -q clean compile -DskipTests` → Exit Code 0。
- 对照实验（真实 yt-dlp 2026.11.23 + aria2c 1.37.0，测试链接 `https://www.w3schools.com/html/mov_bbb.mp4`）：
  - `--downloader <aria2c 全路径> --downloader-args "aria2c:...--no-such-option-xyz"` → `ERROR: aria2c exited with code 28`，exit 1（复现同类失败签名）；
  - 同参数末尾追加 `--downloader native` → 原生下载器完成，exit 0，文件 788493 字节。
- 另测 `aria2c -x 16 -s 16 -k 8M --file-allocation=none ...` 直连普通 HTTPS 资源 → exit 0，说明 aria2c 本身与本机证书/网络无问题，失败与具体平台直链有关。

## 遗留事项与未验证边界

- aria2c 自身的错误输出被 yt-dlp 吞掉（stderr 只有空行 + yt-dlp 的 ERROR 行），**根因仍未确证**，只能确认「aria2c 在该 googlevideo 直链上非 0 退出」；兜底后用户可下载成功，但会退回单连接（速度可能下降）。
- 未做端到端验证：需要登录 cookie 才能复现该视频下载，本机无凭据，实际效果需用户重试一次确认。
- 在线播放的 merge 路径（`YtDlpService.mergeToFile`）同样默认挂 aria2c，本轮未加同类兜底，若该路径也报 aria2c 失败需按相同思路补。
- **后端必须重启才生效**：当前 8082 是 IDEA 调试会话（classpath 指向 `backend/target/classes`），`mvn clean compile` 已刷新 class，需在 IDEA 里 Rerun 一次。
- 未提交 commit。

## 上一轮（已完成）

- `frontend/src/style.css`：`.btn-primary` 改为纯色兜底 `background-color: #EC4899` + 显式 `linear-gradient`，不再依赖 `--tw-gradient-*` 变量链，修复主按钮白底白字不可见。
- 前端 dev 服务重启于 5173，全新 Chrome profile 强刷验证：主按钮为粉紫渐变、白字可见。
