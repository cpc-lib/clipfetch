# 构建阶段：Vite 打包 SPA
FROM node:20-alpine AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

# 运行阶段：Nginx 托管静态资源并反代 /api、/ws
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY frontend/nginx-product.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
