import { Mastra } from '@mastra/core'
import { assistantAgent } from './agents/assistant-agent.ts'
import { customerServiceAgent } from './agents/customer-service-agent.ts'
import { interviewCoachAgent } from './agents/interview-coach-agent.ts'
import { ecommerceApi } from './services/ecommerce-api.ts'
import { startMetricsServer } from './services/metrics-server.ts'

/**
 * Mastra 应用入口
 * 
 * Agent 列表：
 * - assistantAgent: 通用智能助手（天气查询、计算器）
 * - customerServiceAgent: 电商智能客服（订单查询、物流查询、优惠券查询、知识库问答）
 * - interviewCoachAgent: 面试教练（前端面试题库讲解 / 抽题自测 / 分类刷题）
 * 
 * 使用默认内存存储，对话持久化由 my-app 前端负责
 */

export const mastra = new Mastra({
  agents: {
    assistantAgent,
    customerServiceAgent,
    interviewCoachAgent,
  },

  server: {
    port: Number(process.env.PORT) || 4111,
    cors: {
      origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
      credentials: true,
    },
    build: {
      openAPIDocs: true,
      swaggerUI: true,
    },
  },
})

// 启动 /metrics 监控端点（默认 http://localhost:9090/metrics）
startMetricsServer(ecommerceApi)
