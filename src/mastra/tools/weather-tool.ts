import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

/**
 * 天气查询工具
 * 模拟获取指定城市的天气信息
 * 实际项目中可替换为调用真实天气 API
 */
export const weatherTool = createTool({
  id: 'get-weather',
  description: '获取指定城市的当前天气信息，包括温度、湿度和天气状况',
  inputSchema: z.object({
    city: z.string().describe('城市名称，例如：北京、上海、深圳'),
  }),
  outputSchema: z.object({
    city: z.string(),
    temperature: z.number(),
    humidity: z.number(),
    condition: z.string(),
    wind: z.string(),
  }),
  execute: async ({ city }) => {
    // 模拟天气数据 —— 实际项目替换为真实 API
    const weatherData: Record<string, { temperature: number; humidity: number; condition: string; wind: string }> = {
      '北京': { temperature: 28, humidity: 45, condition: '晴天', wind: '东北风 3级' },
      '上海': { temperature: 32, humidity: 72, condition: '多云', wind: '东南风 2级' },
      '深圳': { temperature: 35, humidity: 80, condition: '雷阵雨', wind: '南风 4级' },
      '广州': { temperature: 34, humidity: 75, condition: '多云转晴', wind: '西南风 2级' },
      '杭州': { temperature: 30, humidity: 65, condition: '晴转多云', wind: '东风 1级' },
    }

    const data = weatherData[city] || {
      temperature: 25,
      humidity: 50,
      condition: '未知（模拟数据）',
      wind: '微风',
    }

    return {
      city,
      ...data,
    }
  },
})
