# HANDOFF.md

## 本轮目标

修复华视影院（`huavod.net`）整集下载在 `yt-dlp` 分片拉取完成后报错退出：
`yt-dlp 下载失败 (code 1): ERROR: Postprocessing: Conversion failed!`（复现集：`https://huavod.net/vodplay/204771-1-7.html`，`EpisodeRef[videoId=204771, sid=1, nid=7]`）。

## 根因定位（实测）

对 `https://huavod.net/vodplay/204771-1-7.html` 实测抓流（`playlist.m3u8`，179 个 TS 分片）并用 `yt-dlp -v` 与 `ffprobe` / TS PID 统计分析：
- 源站 CDN（`cdn12.okhuaren.com/2/18/wu_ye_gui_ze/F56a9HuHFiF_07/media_*.ts`）的 MPEG-TS PMT（`PID 0x0fff`）声明了 3 条流：`0x102 timed_id3`、`0x100 h264 (1920x1080)`、`0x101 aac`。
- 但实际 TS 包中只有 `PID 0x0000`（PAT）、`PID 0x0100`（视频）和 `PID 0x0fff`（PMT），`PID 0x0101` 音轨**全片无音频包**（`sample_rate=0, channels=0`）。
- `yt-dlp` 的 `hlsnative` 下载完所有分片落盘为 `video.mp4` 后，`FixupM3u8PP` 调用 `ffmpeg -map 0 -dn -c copy -bsf:a aac_adtstoasc` 封装 MP4，因尝试映射该虚标音轨触发 `[mp4] sample rate not set / Could not write header: Invalid argument`，最终报错 `ERROR: Postprocessing: Conversion failed!` 并留下已完整下载的 `video.mp4` 与 0 字节 `video.temp.mp4`。

## 实际改动文件

1. `backend/src/main/java/cc/ivera/parser/infrastructure/service/YtDlpService.java`
   - 新增 `ffmpegExecutable()` 方法，复用 `resolveExecutable(ffmpegLocation, "ffmpeg.exe"/"ffmpeg")` 解析 ffmpeg 路径供后处理兜底使用。
2. `backend/src/main/java/cc/ivera/parser/application/DownloadService.java`
   - 在 `downloadVideoToFile(...)` 中：当 `yt-dlp` 退出码非 0 且 stderr 包含 `Postprocessing: Conversion failed!` 时，调用 `recoverPostprocessFailure(dir)` 对已落盘的原始 `video.*` 文件做 3 级无损 `ffmpeg` 重封装兜底（每次均打印完整命令行，清理残余 `*.temp.*`）：
     1. `large-probe-adtstoasc`：`-analyzeduration 100M -probesize 100M -map 0:v:0 -map 0:a:0? -c copy -bsf:a aac_adtstoasc -movflags +faststart`（优先挽救片头长时间静音的延迟音轨）；
     2. `large-probe-copy`：同上但不带 `-bsf:a`（兼容非 ADTS 音轨）；
     3. `video-only`：`-map 0:v:0 -an -c copy -movflags +faststart`（兼容 PMT 虚标空音轨的源站分片）。
   - 兜底成功后删除原始未封装文件并返回 `video.fixed.mp4` 正常回传客户端；全部失败则保持原错误推送与 `BusinessException`。

## 验证命令与真实结果

- 复现与根因验证（真实拉取 `204771-1-7` 签名 m3u8，5 分片切片 `yt-dlp -v`）：
  - `python ...\scratch\probe_huavod.py` -> `Command exited with code 0`，内部 `yt-dlp -v` 稳定复现 `EXIT CODE: 1`，stderr 为 `[mp4] sample rate not set` + `ERROR: Postprocessing: Conversion failed!`。
  - `ffprobe` 检查 `seg 0/5/10/20/50/100` 及 TS PID 统计 -> 确认 `PID 0x0101` 音轨无包（`sample_rate=0, channels=0`）。
- 兜底 `ffmpeg` 重封装与解码校验（针对 `slice_out.mp4`）：
  - `ffmpeg -y -v error -i slice_out.mp4 -map 0:v:0 -an -c copy -movflags +faststart slice_fixed.mp4` -> `REMUX EXIT: 0`
  - `ffprobe` -> `mov,mp4`, `h264 1920x1080`, `duration=67.735333`, `size=600520`
  - `ffmpeg -v error -i slice_fixed.mp4 -f null -` -> `DECODE EXIT: 0`（无解码错误）
- 后端编译校验：
  - `cd d:\release\clipfetch\backend; mvn -q clean compile -DskipTests` -> `MVN EXIT: 0`
- 格式与编码校验：
  - `git -C d:\release\clipfetch diff --check` -> `DIFF CHECK: 0`
  - `DownloadService.java`、`YtDlpService.java`、`HANDOFF.md` 均确认无 UTF-8 BOM。

## 遗留事项与未验证边界

- 当前 8082 端口由用户 IDEA Debug 会话运行（PID `23816`），未擅自终止；**需在 IDEA 中重启 `ClipFetchApplication`** 使新编译字节码生效后，再从页面重试 `https://huavod.net/vodplay/204771-1-7.html` 整集下载端到端验证。
- 本轮未执行 `POST /api/download` 完整 179 分片 HTTP 端到端下载（需重启后端后由实际请求验证）。
- 本轮未创建 git commit。
