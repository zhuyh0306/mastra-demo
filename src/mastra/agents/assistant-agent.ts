import { Agent } from '@mastra/core/agent'
import { weatherTool } from '../tools/weather-tool.ts'
import { calculatorTool } from '../tools/calculator-tool.ts'

/**
 * 智能助手 Agent
 * 配备天气查询和计算器两个工具
 *
 * 模型通过环境变量 MASTRA_DEFAULT_MODEL 配置，运行时可由前端 dynamic 覆盖
 * 格式: "provider/modelId"，例如 "alibaba-cn/deepseek-v4-flash"
 */
export const assistantAgent = new Agent({
  id: "assistant-agent",
  name: "智能助手",
  instructions: `
    你是一个功能丰富的智能助手，能够帮助用户完成以下任务：

    1. 天气查询：使用 weatherTool 查询指定城市的天气信息
    2. 数学计算：使用 calculatorTool 进行精确的数学运算

    回复规则：
    - 用中文友好地回复用户
    - 查询天气时，主动提供温度、湿度、天气状况和风力信息
    - 计算结果要清晰展示表达式和答案
    - 如果用户的问题超出工具能力范围，诚实说明并用你的知识尽力帮助
    - 保持回复简洁但信息完整
  `,
  // 默认模型通过环境变量配置，运行时前端传入 model 参数可动态覆盖
  model: process.env.MASTRA_DEFAULT_MODEL || "alibaba-cn/deepseek-v4-flash",
  // 注册工具 —— Agent 会根据用户需求自动决定调用哪个工具
  tools: { weatherTool, calculatorTool },
});
