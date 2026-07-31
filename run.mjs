/**
 * Mastra Demo 运行脚本
 * 演示如何获取 Agent 并发送消息
 *
 * 使用方式：
 *   node run.mjs
 */
import { mastra } from './src/mastra/index.ts'

// ========== 智能助手示例 ==========
console.log('='.repeat(60))
console.log('🤖 智能助手 (assistant-agent) 示例')
console.log('='.repeat(60))

const assistantAgent = mastra.getAgentById('assistant-agent')

console.log('\n=== 示例 1：普通对话 ===')
console.log('用户: 你好，你能做什么？\n')

const response1 = await assistantAgent.generate('你好，你能做什么？')
console.log('助手:', response1.text)
console.log('')

console.log('=== 示例 2：调用天气工具 ===')
console.log('用户: 北京今天天气怎么样？\n')

const response2 = await assistantAgent.generate('北京今天天气怎么样？')
console.log('助手:', response2.text)
console.log('')

// ========== 智能客服示例 ==========
console.log('='.repeat(60))
console.log('🛍️  智能客服 (customer-service-agent) 示例')
console.log('='.repeat(60))

const customerServiceAgent = mastra.getAgentById('customer-service-agent')

console.log('\n=== 示例 1：查询订单状态 ===')
console.log('用户: 帮我查一下我的订单 ORD20260728001 发货了吗？\n')

const csResponse1 = await customerServiceAgent.generate('帮我查一下我的订单 ORD20260728001 发货了吗？')
console.log('客服:', csResponse1.text)
console.log('')

console.log('=== 示例 2：查询物流信息 ===')
console.log('用户: 我的快递到哪了？订单号 ORD20260728001\n')

const csResponse2 = await customerServiceAgent.generate('我的快递到哪了？订单号 ORD20260728001')
console.log('客服:', csResponse2.text)
console.log('')

console.log('=== 示例 3：查询优惠券 ===')
console.log('用户: 我有什么优惠券可以用？\n')

const csResponse3 = await customerServiceAgent.generate('我有什么优惠券可以用？')
console.log('客服:', csResponse3.text)
console.log('')

console.log('=== 示例 4：查询退换货政策 ===')
console.log('用户: 你们的退换货政策是什么？\n')

const csResponse4 = await customerServiceAgent.generate('你们的退换货政策是什么？')
console.log('客服:', csResponse4.text)
console.log('')

console.log('=== 示例 5：查询产品保修 ===')
console.log('用户: 产品保修政策是怎样的？\n')

const csResponse5 = await customerServiceAgent.generate('产品保修政策是怎样的？')
console.log('客服:', csResponse5.text)
console.log('')

console.log('\n✅ 所有示例运行完成！')
