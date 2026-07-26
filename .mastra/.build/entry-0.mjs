import { Mastra } from '@mastra/core';
import { Agent } from '@mastra/core/agent';
import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

"use strict";
const weatherTool = createTool({
  id: "get-weather",
  description: "\u83B7\u53D6\u6307\u5B9A\u57CE\u5E02\u7684\u5F53\u524D\u5929\u6C14\u4FE1\u606F\uFF0C\u5305\u62EC\u6E29\u5EA6\u3001\u6E7F\u5EA6\u548C\u5929\u6C14\u72B6\u51B5",
  inputSchema: z.object({
    city: z.string().describe("\u57CE\u5E02\u540D\u79F0\uFF0C\u4F8B\u5982\uFF1A\u5317\u4EAC\u3001\u4E0A\u6D77\u3001\u6DF1\u5733")
  }),
  outputSchema: z.object({
    city: z.string(),
    temperature: z.number(),
    humidity: z.number(),
    condition: z.string(),
    wind: z.string()
  }),
  execute: async ({ city }) => {
    const weatherData = {
      "\u5317\u4EAC": { temperature: 28, humidity: 45, condition: "\u6674\u5929", wind: "\u4E1C\u5317\u98CE 3\u7EA7" },
      "\u4E0A\u6D77": { temperature: 32, humidity: 72, condition: "\u591A\u4E91", wind: "\u4E1C\u5357\u98CE 2\u7EA7" },
      "\u6DF1\u5733": { temperature: 35, humidity: 80, condition: "\u96F7\u9635\u96E8", wind: "\u5357\u98CE 4\u7EA7" },
      "\u5E7F\u5DDE": { temperature: 34, humidity: 75, condition: "\u591A\u4E91\u8F6C\u6674", wind: "\u897F\u5357\u98CE 2\u7EA7" },
      "\u676D\u5DDE": { temperature: 30, humidity: 65, condition: "\u6674\u8F6C\u591A\u4E91", wind: "\u4E1C\u98CE 1\u7EA7" }
    };
    const data = weatherData[city] || {
      temperature: 25,
      humidity: 50,
      condition: "\u672A\u77E5\uFF08\u6A21\u62DF\u6570\u636E\uFF09",
      wind: "\u5FAE\u98CE"
    };
    return {
      city,
      ...data
    };
  }
});

"use strict";
const calculatorTool = createTool({
  id: "calculator",
  description: "\u6267\u884C\u57FA\u7840\u6570\u5B66\u8BA1\u7B97\uFF0C\u652F\u6301\u52A0\u3001\u51CF\u3001\u4E58\u3001\u9664\u56DB\u5219\u8FD0\u7B97",
  inputSchema: z.object({
    expression: z.string().describe("\u6570\u5B66\u8868\u8FBE\u5F0F\uFF0C\u4F8B\u5982\uFF1A2 + 3, 10 * 5, 100 / 4")
  }),
  outputSchema: z.object({
    expression: z.string(),
    result: z.number()
  }),
  execute: async ({ expression }) => {
    const sanitized = expression.replace(/[^0-9+\-*/.() ]/g, "");
    try {
      const result = new Function(`return (${sanitized})`)();
      if (typeof result !== "number" || !isFinite(result)) {
        return { expression, result: NaN };
      }
      return {
        expression,
        result: Math.round(result * 1e4) / 1e4
      };
    } catch {
      return { expression, result: NaN };
    }
  }
});

"use strict";
const assistantAgent = new Agent({
  id: "assistant-agent",
  name: "\u667A\u80FD\u52A9\u624B",
  instructions: `
    \u4F60\u662F\u4E00\u4E2A\u529F\u80FD\u4E30\u5BCC\u7684\u667A\u80FD\u52A9\u624B\uFF0C\u80FD\u591F\u5E2E\u52A9\u7528\u6237\u5B8C\u6210\u4EE5\u4E0B\u4EFB\u52A1\uFF1A

    1. \u5929\u6C14\u67E5\u8BE2\uFF1A\u4F7F\u7528 weatherTool \u67E5\u8BE2\u6307\u5B9A\u57CE\u5E02\u7684\u5929\u6C14\u4FE1\u606F
    2. \u6570\u5B66\u8BA1\u7B97\uFF1A\u4F7F\u7528 calculatorTool \u8FDB\u884C\u7CBE\u786E\u7684\u6570\u5B66\u8FD0\u7B97

    \u56DE\u590D\u89C4\u5219\uFF1A
    - \u7528\u4E2D\u6587\u53CB\u597D\u5730\u56DE\u590D\u7528\u6237
    - \u67E5\u8BE2\u5929\u6C14\u65F6\uFF0C\u4E3B\u52A8\u63D0\u4F9B\u6E29\u5EA6\u3001\u6E7F\u5EA6\u3001\u5929\u6C14\u72B6\u51B5\u548C\u98CE\u529B\u4FE1\u606F
    - \u8BA1\u7B97\u7ED3\u679C\u8981\u6E05\u6670\u5C55\u793A\u8868\u8FBE\u5F0F\u548C\u7B54\u6848
    - \u5982\u679C\u7528\u6237\u7684\u95EE\u9898\u8D85\u51FA\u5DE5\u5177\u80FD\u529B\u8303\u56F4\uFF0C\u8BDA\u5B9E\u8BF4\u660E\u5E76\u7528\u4F60\u7684\u77E5\u8BC6\u5C3D\u529B\u5E2E\u52A9
    - \u4FDD\u6301\u56DE\u590D\u7B80\u6D01\u4F46\u4FE1\u606F\u5B8C\u6574
  `,
  // 默认模型通过环境变量配置，运行时前端传入 model 参数可动态覆盖
  model: process.env.MASTRA_DEFAULT_MODEL || "alibaba-cn/deepseek-v4-flash",
  // 注册工具 —— Agent 会根据用户需求自动决定调用哪个工具
  tools: { weatherTool, calculatorTool }
});

"use strict";
const mastra = new Mastra({
  agents: {
    assistantAgent
  },
  server: {
    port: Number(process.env.PORT) || 4111,
    cors: {
      origin: process.env.CORS_ORIGIN?.split(",") || ["http://localhost:3000"],
      credentials: true
    },
    build: {
      openAPIDocs: true,
      swaggerUI: true
    }
  }
});

export { mastra };
