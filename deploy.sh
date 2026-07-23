#!/bin/bash
# ============================================
# Mastra Demo 阿里云 ECS 部署脚本
# 用法：./deploy.sh
# ============================================

set -e

# 配置项（根据实际情况修改）
REMOTE_HOST="8.133.180.60"
REMOTE_USER="root"
PROJECT_NAME="mastra-demo"
REMOTE_DIR="/opt/$PROJECT_NAME"
DOMAIN="8.133.180.60"

# 颜色输出
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}=== Mastra Demo 部署开始 ===${NC}"

# 1. 构建镜像
echo -e "${YELLOW}[1/5] 构建 Docker 镜像...${NC}"
podman build -t $PROJECT_NAME:latest .

# 2. 保存镜像并传输到服务器
echo -e "${YELLOW}[2/5] 传输镜像到服务器...${NC}"
podman save $PROJECT_NAME:latest | gzip > $PROJECT_NAME.tar.gz
scp $PROJECT_NAME.tar.gz $REMOTE_USER@$REMOTE_HOST:/tmp/
rm $PROJECT_NAME.tar.gz

# 3. 在服务器上加载镜像并启动
echo -e "${YELLOW}[3/5] 服务器部署中...${NC}"
ssh $REMOTE_USER@$REMOTE_HOST << EOF
  set -e

  # 加载镜像
  docker load < /tmp/$PROJECT_NAME.tar.gz
  rm /tmp/$PROJECT_NAME.tar.gz

  # 创建目录
  mkdir -p $REMOTE_DIR

  # 复制 docker-compose 和 .env（如果存在本地 .env）
  # 注意：实际部署时建议将 .env 安全地放到服务器上
EOF

# 4. 传输 docker-compose 和 nginx 配置
echo -e "${YELLOW}[4/5] 传输配置文件...${NC}"
scp docker-compose.yml nginx.conf $REMOTE_USER@$REMOTE_HOST:$REMOTE_DIR/

# 5. 远程启动服务
echo -e "${YELLOW}[5/5] 启动服务...${NC}"
ssh $REMOTE_USER@$REMOTE_HOST << EOF
  set -e
  cd $REMOTE_DIR

  # 停止旧容器
  docker-compose down 2>/dev/null || true

  # 启动新容器
  docker-compose up -d

  # 等待服务就绪
  sleep 5

  # 测试健康检查
  if curl -sf http://127.0.0.1:4111/health > /dev/null; then
    echo "服务启动成功！"
  else
    echo "服务启动失败，请检查日志：docker-compose logs"
    exit 1
  fi
EOF

echo -e "${GREEN}=== 部署完成 ===${NC}"
echo -e "访问地址：${YELLOW}https://$DOMAIN${NC}"
echo -e "API 文档：${YELLOW}https://$DOMAIN/swagger-ui${NC}"
