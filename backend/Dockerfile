# 构建阶段：Maven 多模块（backend 依赖 server/native-v2-*）
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY . .
RUN mvn -q -DskipTests -pl backend -am package

# 运行阶段：JRE 21 + 外部下载工具链
FROM eclipse-temurin:21-jre-jammy

# ffmpeg/aria2：音视频合并与多线程下载；python3+yt-dlp：站点解析；node：CCTV h5e 解密；
# curl/unzip：安装 deno（YouTube PO token/BotGuard）；tini：PID1 信号转发
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       ffmpeg aria2 curl ca-certificates unzip python3 python3-pip nodejs tini \
    && rm -rf /var/lib/apt/lists/* \
    && pip3 install --no-cache-dir --break-system-packages yt-dlp \
    && curl -fsSL https://deno.land/install.sh | DENO_INSTALL=/usr/local sh -s -- -y

WORKDIR /app
COPY --from=build /workspace/backend/target/app.jar /app/backend.jar

# 数据目录（下载、日志、播放缓存、各 sidecar profile）
VOLUME ["/data"]
EXPOSE 8082

ENV SERVER_PORT=8082 \
    DOWNLOADS_DIR=/data/downloads/parser \
    LOGS_DIR=/data/logs \
    PLAY_MERGE_CACHE_DIR=/data/downloads/play-cache \
    YTDLP_PATH=/usr/local/bin/yt-dlp \
    FFMPEG_LOCATION=/usr/bin \
    ARIA2C_PATH=/usr/bin/aria2c \
    JS_RUNTIME_PATH=/usr/local/bin/deno \
    NODE_EXE=node \
    JAVA_TOOL_OPTIONS="-Xms256m -Xmx1024m -Dfile.encoding=UTF-8"

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["java", "-jar", "/app/backend.jar"]
