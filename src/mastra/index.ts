import { Mastra } from '@mastra/core'
import { assistantAgent } from './agents/assistant-agent.ts'

/**
 * Mastra 应用入口
 * 在这里注册所有 Agent、Workflow、Tool 等资源
 */
export const mastra = new Mastra({
  agents: { assistantAgent },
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
