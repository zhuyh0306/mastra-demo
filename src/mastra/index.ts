import { Mastra } from '@mastra/core'
import { assistantAgent } from './agents/assistant-agent.ts'

/**
 * Mastra 应用入口
 * 使用默认内存存储，对话持久化由 my-app 前端负责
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
