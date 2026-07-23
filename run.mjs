/**
 * Mastra Demo 运行脚本
 * 演示如何获取 Agent 并发送消息
 *
 * 使用方式：
 *   node run.mjs
 */
import { mastra } from './src/mastra/index.ts'

// 获取注册的 Agent
const agent = mastra.getAgentById('assistant-agent')

// ========== 示例 1：普通对话 ==========
console.log('=== 示例 1：普通对话 ===')
console.log('用户: 你好，你能做什么？\n')

const response1 = await agent.generate('你好，你能做什么？')
console.log('助手:', response1.text)
console.log('')

// ========== 示例 2：调用天气工具 ==========
console.log('=== 示例 2：调用天气工具 ===')
console.log('用户: 北京今天天气怎么样？\n')

const response2 = await agent.generate('北京今天天气怎么样？')
console.log('助手:', response2.text)
console.log('')

// ========== 示例 3：调用计算器工具 ==========
console.log('=== 示例 3：调用计算器工具 ===')
console.log('用户: 帮我算一下 1234 * 5678 等于多少？\n')

const response3 = await agent.generate('帮我算一下 1234 * 5678 等于多少？')
console.log('助手:', response3.text)
console.log('')

// ========== 示例 4：流式输出 ==========
console.log('=== 示例 4：流式输出 ===')
console.log('用户: 用一首诗描述深圳的天气\n')

const stream = await agent.stream('用一首诗描述深圳的天气')
for await (const chunk of stream.textStream) {
  process.stdout.write(chunk)
}
console.log('\n')
