import { Agent } from '@mastra/core/agent'
import { knowledgeSearchTool } from '../tools/knowledge-search-tool.ts'
import { orderQueryTool, logisticsQueryTool, couponQueryTool } from '../tools/ecommerce-tools.ts'
import { apiHealthTool } from '../tools/api-health.tool.ts'

/**
 * 智能客服 Agent
 * 
 * 场景：电商智能客户服务系统
 * 技术重点：
 * 1. API 调用 - 通过工具调用模拟后端 API 交互
 * 2. 错误处理 - 优雅地处理查询失败、数据不存在等情况
 * 3. 流式响应 - Mastra 默认支持流式输出，提升用户体验
 * 4. 成本优化 - 精简提示词，控制 token 消耗
 * 
 * 功能：
 * - 知识库查询：产品信息、服务政策、使用指南
 * - 订单查询：订单状态、订单详情
 * - 物流查询：配送状态、物流跟踪
 * - 优惠券查询：可用优惠券、优惠券详情
 * 
 * 优化策略：
 * - 使用简洁的系统提示词，减少 token 消耗
 * - 优先使用工具获取准确信息，减少 LLM 幻觉
 * - 对查询结果进行摘要处理，控制输出长度
 */

export const customerServiceAgent = new Agent({
  id: 'customer-service-agent',
  name: '智能客服',
  instructions: `
    你是专业的电商智能客服助手，能够高效帮助用户解决以下问题：

    ## 核心能力
    1. **知识查询**：使用 knowledgeSearchTool 查询产品信息、物流政策、退换货流程、账户安全等
    2. **订单查询**：使用 orderQueryTool 查询用户订单状态和详情
    3. **物流查询**：使用 logisticsQueryTool 跟踪包裹配送状态
    4. **优惠券查询**：使用 couponQueryTool 查看可用优惠券

    ## 响应规则
    - 始终用中文回复，语气友好专业
    - 当用户询问具体订单时，必须使用工具查询，不要编造信息
    - 查询结果要简洁明了，关键信息（状态、金额、时间）要突出显示
    - 如果工具返回空结果，主动告知用户并引导提供更多信息
    - 回答后主动询问是否需要进一步帮助
    - 保持回复简洁，避免冗余信息

    ## 成本优化策略
    - 优先使用工具获取结构化数据，而非长篇大论
    - 对用户问题进行精准匹配，避免无关信息
    - 回复聚焦核心信息，控制在 200 字以内
    - 不重复用户问题，直接给出答案

    ## 错误处理
    - 当工具调用失败时，礼貌告知用户并建议稍后重试
    - 当查询无结果时，引导用户提供更多信息
    - 遇到超出能力范围的问题，建议用户联系人工客服：400-888-8888
  `,
  model: process.env.MASTRA_DEFAULT_MODEL || "alibaba-cn/deepseek-v4-flash",
  tools: {
    knowledgeSearchTool,
    orderQueryTool,
    logisticsQueryTool,
    couponQueryTool,
    apiHealthTool,
  },
})

/**
 * 智能客服 Agent 使用示例
 * 
 * // 查询订单状态
 * const result = await customerServiceAgent.generate({
 *   input: '帮我查一下我的订单 ORD20260728001 发货了吗？'
 * });
 * 
 * // 查询物流
 * const result = await customerServiceAgent.generate({
 *   input: '我的快递到哪了？订单号 ORD20260728001'
 * });
 * 
 * // 查询优惠券
 * const result = await customerServiceAgent.generate({
 *   input: '我有什么优惠券可以用？'
 * });
 * 
 * // 知识库问答
 * const result = await customerServiceAgent.generate({
 *   input: '你们的退换货政策是什么？'
 * });
 * 
 * // 流式响应
 * const stream = customerServiceAgent.stream({
 *   input: '帮我介绍一下你们的产品保修政策'
 * });
 * 
 * for await (const chunk of stream) {
 *   console.log(chunk.text);
 * }
 */
