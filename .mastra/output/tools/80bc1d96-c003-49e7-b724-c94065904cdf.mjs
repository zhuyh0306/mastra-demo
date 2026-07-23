import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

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

export { weatherTool };
