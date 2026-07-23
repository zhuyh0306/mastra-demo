# 轻量级 Dockerfile - 适用于低内存服务器（1-2GB）
# 跳过 mastra build，直接运行源码

FROM node:22-alpine

WORKDIR /app

# 安装基础依赖
RUN apk add --no-cache gcompat

# 复制依赖文件并安装（使用 npm install 更省内存）
COPY package.json ./
RUN npm install --omit=dev --no-fund --no-audit

# 复制源码
COPY src/ ./src/
COPY tsconfig.json ./

# 设置环境变量
ENV NODE_ENV=production
ENV PORT=4111

EXPOSE 4111

# 启动 Mastra dev server
CMD ["npx", "mastra", "start"]
