# ClipFetch Linux 运行软件部署说明

本文说明如何在 Linux 上部署 `deploy/` 目录中 Windows 软件对应的 Linux 版本，并提供两种部署方式：

1. 使用项目根目录的 `docker-compose-product.yml` 部署完整项目，工具全部运行在容器中。
2. 不使用 Docker 时，在 Linux 宿主机手工安装各工具。

手工安装命令以 **Ubuntu/Debian、x86_64、Bash** 为前提，示例将工具统一安装到 `/opt/clipfetch/tools`。其他架构或发行版需要更换安装包或包管理器。

## 1. 软件版本与 Linux 下载地址

| 软件 | 当前 `deploy/` 中的 Windows 版本 | Linux 对应版本 |
|---|---|---|
| aria2 | 1.37.0 | [1.37.0 官方源码包](https://github.com/aria2/aria2/releases/download/release-1.37.0/aria2-1.37.0.tar.xz)；普通安装建议使用发行版仓库 |
| Deno | 2.9.7 | [同版本 Linux x86_64 ZIP](https://github.com/denoland/deno/releases/download/v2.9.7/deno-x86_64-unknown-linux-gnu.zip) |
| FFmpeg | n9.0.2-12-gc867e13549-20260927 | [BtbN Linux x86_64 静态包](https://github.com/BtbN/FFmpeg-Builds/releases/latest/download/ffmpeg-master-latest-linux64-gpl.tar.xz)，是最新构建，不保证与 Windows 快照一致 |
| JDK | Amazon Corretto 21.0.11 | [同版本 Linux x64 tar.gz](https://corretto.aws/downloads/resources/21.0.11.10.1/amazon-corretto-21.0.11.10.1-linux-x64.tar.gz) |
| Node.js | v24.21.0 | [同版本 Linux x64 tar.xz](https://nodejs.org/dist/v24.21.0/node-v24.21.0-linux-x64.tar.xz) |
| yt-dlp | 2026.11.23 | [同版本 Linux 独立可执行文件](https://github.com/yt-dlp/yt-dlp/releases/download/2026.11.23/yt-dlp_linux) |
| Nginx | `deploy/` 中只有配置文件 | 使用发行版仓库或 [Nginx 官方下载页](https://nginx.org/en/download.html) |

以上具体文件下载链接已于 2026-12-08 通过 HTTP HEAD 请求核对，均返回 HTTP 200。Windows 的 `.exe` 文件不能直接复制到 Linux 使用。

## 2. 架构检查

在 Linux 服务器执行：

```bash
uname -m
```

本文的 x86_64 安装包要求输出：

```text
x86_64
```

如果输出 `aarch64`，不要继续使用本文中的 x86_64 下载地址。

## 3. 方式一：使用 Compose 部署完整项目（推荐）

使用项目根目录的 [docker-compose-product.yml](../docker-compose-product.yml) 时，宿主机不需要重复安装 JDK、Node.js、FFmpeg、Deno、aria2、yt-dlp 和 Nginx：

- 后端镜像已经安装 JRE 21 和后端工具链，见 [backend/Dockerfile](../backend/Dockerfile)。
- 前端镜像使用 Nginx 托管构建产物并反向代理后端。
- MySQL、Redis、Native v2 Worker 和证书服务由 Compose 编排。

### 3.1 安装 Docker

安装 Docker Engine 与 Compose 插件，可参考 [Docker 官方 Ubuntu 安装文档](https://docs.docker.com/engine/install/ubuntu/)。

安装后检查：

```bash
docker --version
docker compose version
```

### 3.2 配置生产参数

将项目放到 Linux 服务器的 `/opt/clipfetch`，在项目根目录 `.env` 中设置或修改以下 Compose 变量：

```dotenv
MYSQL_ROOT_PASSWORD=替换为强密码
JWT_SECRET=替换为足够长的随机字符串
PRODUCT_WEB_PORT=8088
```

不要在生产环境沿用 Compose 中的默认 MySQL 密码和 JWT 密钥。

### 3.3 校验并启动

```bash
cd /opt/clipfetch

docker compose -f docker-compose-product.yml config -q

docker compose -f docker-compose-product.yml up -d --build
```

检查容器状态：

```bash
docker compose -f docker-compose-product.yml ps
```

查看后端与前端日志：

```bash
docker compose -f docker-compose-product.yml logs -f backend frontend
```

浏览器访问：

```text
http://服务器IP:8088
```

如果服务器启用了 UFW，可放行前端端口：

```bash
sudo ufw allow 8088/tcp
```

使用 Compose 部署时，可以跳过第 4 节的手工安装步骤。

## 4. 方式二：在 Linux 宿主机手工安装

适用于直接运行后端 JAR、不使用后端 Docker 镜像的场景。

### 4.1 安装基础软件、aria2 和 Nginx

```bash
sudo apt update

sudo apt install -y \
  ca-certificates \
  curl \
  tar \
  unzip \
  xz-utils \
  aria2 \
  nginx
```

创建工具目录：

```bash
sudo mkdir -p /opt/clipfetch/tools/{jdk21,deno,ffmpeg,nodejs,yt-dlp}
```

### 4.2 安装 Amazon Corretto JDK 21.0.11

```bash
curl -fL \
  https://corretto.aws/downloads/resources/21.0.11.10.1/amazon-corretto-21.0.11.10.1-linux-x64.tar.gz \
  -o /tmp/corretto21.tar.gz

sudo tar -xzf /tmp/corretto21.tar.gz \
  -C /opt/clipfetch/tools/jdk21 \
  --strip-components=1
```

### 4.3 安装 Deno 2.9.7

```bash
curl -fL \
  https://github.com/denoland/deno/releases/download/v2.9.7/deno-x86_64-unknown-linux-gnu.zip \
  -o /tmp/deno.zip

sudo unzip -o /tmp/deno.zip -d /opt/clipfetch/tools/deno
sudo chmod 0755 /opt/clipfetch/tools/deno/deno
```

### 4.4 安装 FFmpeg Linux 静态版

```bash
curl -fL \
  https://github.com/BtbN/FFmpeg-Builds/releases/latest/download/ffmpeg-master-latest-linux64-gpl.tar.xz \
  -o /tmp/ffmpeg.tar.xz

sudo tar -xJf /tmp/ffmpeg.tar.xz \
  -C /opt/clipfetch/tools/ffmpeg \
  --strip-components=1
```

主要程序位于：

```text
/opt/clipfetch/tools/ffmpeg/bin/ffmpeg
/opt/clipfetch/tools/ffmpeg/bin/ffprobe
```

### 4.5 安装 Node.js 24.21.0

```bash
curl -fL \
  https://nodejs.org/dist/v24.21.0/node-v24.21.0-linux-x64.tar.xz \
  -o /tmp/nodejs.tar.xz

sudo tar -xJf /tmp/nodejs.tar.xz \
  -C /opt/clipfetch/tools/nodejs \
  --strip-components=1
```

### 4.6 安装 yt-dlp 2026.11.23

```bash
curl -fL \
  https://github.com/yt-dlp/yt-dlp/releases/download/2026.11.23/yt-dlp_linux \
  -o /tmp/yt-dlp

sudo install -m 0755 \
  /tmp/yt-dlp \
  /opt/clipfetch/tools/yt-dlp/yt-dlp
```

### 4.7 配置系统 PATH

```bash
sudo tee /etc/profile.d/clipfetch-tools.sh >/dev/null <<'EOF'
export JAVA_HOME=/opt/clipfetch/tools/jdk21
export PATH=/opt/clipfetch/tools/jdk21/bin:/opt/clipfetch/tools/nodejs/bin:/opt/clipfetch/tools/deno:/opt/clipfetch/tools/ffmpeg/bin:/opt/clipfetch/tools/yt-dlp:$PATH
EOF

source /etc/profile.d/clipfetch-tools.sh
```

如果通过 `systemd` 启动后端，还需要在服务单元中显式配置相应环境变量，不能只依赖 `/etc/profile.d`。

### 4.8 配置 ClipFetch 工具路径

在服务器项目根目录 `.env` 中，将原有 Windows 工具路径改为：

```dotenv
FFMPEG_LOCATION=/opt/clipfetch/tools/ffmpeg/bin
JS_RUNTIME_PATH=/opt/clipfetch/tools/deno/deno
ARIA2C_PATH=/usr/bin/aria2c
YTDLP_PATH=/opt/clipfetch/tools/yt-dlp/yt-dlp
NODE_EXE=/opt/clipfetch/tools/nodejs/bin/node
```

这里只修改已有配置项的值，不增加或删除配置键。若改变了实际安装目录，需要同步调整以上路径。

### 4.9 调整 Nginx 配置

[deploy/nginx.conf](nginx.conf) 当前是 Windows 示例，至少需要修改静态资源目录：

```nginx
root /opt/clipfetch/frontend/dist;
```

两处后端反代地址按项目默认端口改为：

```nginx
proxy_pass http://127.0.0.1:8082;
```

该文件包含完整的 `events {}` 和 `http {}`，不要直接复制到 `sites-enabled`。可以参考其中的 `server` 块创建站点配置，或者将其作为完整主配置使用。

配置完成后检查并加载：

```bash
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
```

## 5. 安装结果验证

```bash
java -version
node --version
npm --version
deno --version
ffmpeg -version
ffprobe -version
yt-dlp --version
aria2c --version
nginx -v
```

应重点确认：

- Java：`21.0.11`
- Node.js：`v24.21.0`
- Deno：`2.9.7`
- yt-dlp：`2026.11.23`
- aria2：发行版仓库提供的版本，不保证严格等于 `1.37.0`
- FFmpeg：BtbN 最新 Linux 构建，不保证与 Windows 随包快照一致

也可以直接使用绝对路径排查 PATH 问题：

```bash
/opt/clipfetch/tools/jdk21/bin/java -version
/opt/clipfetch/tools/nodejs/bin/node --version
/opt/clipfetch/tools/deno/deno --version
/opt/clipfetch/tools/ffmpeg/bin/ffmpeg -version
/opt/clipfetch/tools/yt-dlp/yt-dlp --version
/usr/bin/aria2c --version
```

## 6. 部署边界与注意事项

- 本文中的手工安装命令尚未在远端 Linux 主机实际执行，部署后必须运行第 5 节进行验证。
- `docker-compose-product.yml` 已通过 Compose 配置语法校验，但尚未完成全量镜像构建和端到端运行验证；首次启动必须检查容器状态和日志。
- 纯容器部署不包含依赖系统 Chrome 与扫码登录的 QQ音乐、酷狗、腾讯、酷播等 sidecar。
- qBittorrent v0、aMule 和 FTP 在生产 Compose 中默认关闭，需要时应单独部署对应服务并调整配置。
- 不要使用 `docker compose down -v` 清理环境，除非明确需要删除 MySQL、下载数据和 Native v2 数据卷。
