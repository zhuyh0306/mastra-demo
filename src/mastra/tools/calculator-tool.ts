import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

/**
 * 计算器工具
 * 支持基础四则运算，展示 Agent 如何使用工具进行数学计算
 */
export const calculatorTool = createTool({
  id: 'calculator',
  description: '执行基础数学计算，支持加、减、乘、除四则运算',
  inputSchema: z.object({
    expression: z.string().describe('数学表达式，例如：2 + 3, 10 * 5, 100 / 4'),
  }),
  outputSchema: z.object({
    expression: z.string(),
    result: z.number(),
  }),
  execute: async ({ expression }) => {
    // 安全解析数学表达式（仅允许数字和运算符）
    const sanitized = expression.replace(/[^0-9+\-*/.() ]/g, '')

    try {
      // 使用 Function 构造器安全计算（demo 用途）
      const result = new Function(`return (${sanitized})`)()

      if (typeof result !== 'number' || !isFinite(result)) {
        return { expression, result: NaN }
      }

      // 保留合理精度
      return {
        expression,
        result: Math.round(result * 10000) / 10000,
      }
    } catch {
      return { expression, result: NaN }
    }
  },
})
