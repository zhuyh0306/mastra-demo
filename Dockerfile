# 轻量级 Dockerfile - 低内存服务器 1~2GB
FROM node:22-alpine

WORKDIR /app
RUN apk add --no-cache gcompat

COPY package.json ./
# ⚠️ build 需要开发依赖，不能 --omit=dev！
RUN npm install --no-fund --no-audit

COPY src/ ./src/
COPY tsconfig.json ./

# 关键：容器内执行编译，生成 .mastra/output
RUN npx mastra build

ENV NODE_ENV=production
ENV PORT=4111
EXPOSE 4111

# 编译完成后直接运行产物，不再使用mastra start
CMD ["node", ".mastra/output/index.mjs"]