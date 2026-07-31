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
const knowledgeSearchTool = createTool({
  id: "knowledge-search",
  description: "\u6839\u636E\u5173\u952E\u8BCD\u6216\u95EE\u9898\u67E5\u8BE2\u7535\u5546\u77E5\u8BC6\u5E93\uFF0C\u83B7\u53D6\u4EA7\u54C1\u4FE1\u606F\u3001\u670D\u52A1\u653F\u7B56\u3001\u4F7F\u7528\u6307\u5357\u7B49",
  inputSchema: z.object({
    query: z.string().describe("\u7528\u6237\u7684\u95EE\u9898\u6216\u641C\u7D22\u5173\u952E\u8BCD"),
    category: z.enum(["\u4EA7\u54C1", "\u7269\u6D41", "\u9000\u6362\u8D27", "\u8D26\u6237", "\u4FC3\u9500", "\u5176\u4ED6"]).optional().describe("\u77E5\u8BC6\u5206\u7C7B\uFF0C\u53EF\u9009\uFF1A\u4EA7\u54C1\u3001\u7269\u6D41\u3001\u9000\u6362\u8D27\u3001\u8D26\u6237\u3001\u4FC3\u9500\u3001\u5176\u4ED6")
  }),
  outputSchema: z.object({
    results: z.array(z.object({
      title: z.string(),
      content: z.string(),
      relevance: z.number()
    })),
    totalCount: z.number()
  }),
  execute: async ({ query, category }) => {
    const knowledgeBase = {
      product: [
        {
          title: "\u4EA7\u54C1\u4FDD\u4FEE\u653F\u7B56",
          content: "\u6211\u4EEC\u6240\u6709\u4EA7\u54C1\u5747\u63D0\u4F9B12\u4E2A\u6708\u7684\u514D\u8D39\u4FDD\u4FEE\u670D\u52A1\u3002\u90E8\u5206\u9AD8\u7AEF\u4EA7\u54C1\u4EAB\u53D724\u4E2A\u6708\u4FDD\u4FEE\u3002\u4FDD\u4FEE\u671F\u5185\u51FA\u73B0\u975E\u4EBA\u4E3A\u635F\u574F\uFF0C\u53EF\u514D\u8D39\u7EF4\u4FEE\u6216\u66F4\u6362\u3002",
          categories: ["\u4EA7\u54C1", "\u4FDD\u4FEE"]
        },
        {
          title: "\u4EA7\u54C1\u89C4\u683C\u67E5\u8BE2",
          content: "\u60A8\u53EF\u4EE5\u5728\u5546\u54C1\u8BE6\u60C5\u9875\u67E5\u770B\u5B8C\u6574\u7684\u4EA7\u54C1\u89C4\u683C\u53C2\u6570\u8868\uFF0C\u5305\u62EC\u5C3A\u5BF8\u3001\u91CD\u91CF\u3001\u989C\u8272\u3001\u6750\u8D28\u7B49\u8BE6\u7EC6\u4FE1\u606F\u3002\u5982\u9700\u8981\u66F4\u8BE6\u7EC6\u7684\u6280\u672F\u6587\u6863\uFF0C\u8BF7\u8054\u7CFB\u5BA2\u670D\u3002",
          categories: ["\u4EA7\u54C1", "\u89C4\u683C"]
        },
        {
          title: "\u4EA7\u54C1\u4F7F\u7528\u6307\u5357",
          content: '\u6BCF\u4EF6\u5546\u54C1\u5747\u9644\u5E26\u8BE6\u7EC6\u7684\u7528\u6237\u624B\u518C\u3002\u60A8\u4E5F\u53EF\u4EE5\u5728\u5B98\u7F51"\u652F\u6301\u4E2D\u5FC3"\u4E0B\u8F7D\u7535\u5B50\u7248\u624B\u518C\uFF0C\u6216\u89C2\u770B\u4EA7\u54C1\u4F7F\u7528\u89C6\u9891\u6559\u7A0B\u3002',
          categories: ["\u4EA7\u54C1", "\u4F7F\u7528\u6307\u5357"]
        }
      ],
      logistics: [
        {
          title: "\u914D\u9001\u65F6\u6548\u8BF4\u660E",
          content: "\u666E\u901A\u914D\u9001\uFF1A\u4E0B\u5355\u540E24-48\u5C0F\u65F6\u5185\u53D1\u8D27\uFF0C\u9884\u8BA13-5\u4E2A\u5DE5\u4F5C\u65E5\u9001\u8FBE\u3002\u52A0\u6025\u914D\u9001\uFF1A\u4E0B\u5355\u540E4\u5C0F\u65F6\u5185\u53D1\u8D27\uFF0C\u9884\u8BA11-2\u4E2A\u5DE5\u4F5C\u65E5\u9001\u8FBE\uFF08\u52A0\u6536\u8FD0\u8D39\uFF09\u3002",
          categories: ["\u7269\u6D41", "\u914D\u9001"]
        },
        {
          title: "\u8FD0\u8D39\u8BA1\u7B97\u89C4\u5219",
          content: "\u5168\u56FD\u5305\u90AE\uFF08\u504F\u8FDC\u5730\u533A\u9664\u5916\uFF09\u3002\u5355\u7B14\u8BA2\u5355\u6EE199\u5143\u514D\u8FD0\u8D39\uFF0C\u672A\u6EE199\u5143\u6536\u53D610\u5143\u8FD0\u8D39\u3002\u504F\u8FDC\u5730\u533A\uFF08\u897F\u85CF\u3001\u65B0\u7586\u3001\u9752\u6D77\u7B49\uFF09\u9700\u52A0\u6536\u504F\u8FDC\u5730\u533A\u9644\u52A0\u8D39\u3002",
          categories: ["\u7269\u6D41", "\u8FD0\u8D39"]
        },
        {
          title: "\u7269\u6D41\u67E5\u8BE2\u65B9\u5F0F",
          content: '\u60A8\u53EF\u4EE5\u901A\u8FC7\u4EE5\u4E0B\u65B9\u5F0F\u67E5\u8BE2\u7269\u6D41\u72B6\u6001\uFF1A1\uFF09\u8BA2\u5355\u8BE6\u60C5\u9875\u70B9\u51FB"\u67E5\u770B\u7269\u6D41"\uFF1B2\uFF09\u53D1\u9001\u7269\u6D41\u5355\u53F7\u5230\u5B98\u65B9\u5FAE\u4FE1\u516C\u4F17\u53F7\uFF1B3\uFF09\u62E8\u6253\u5BA2\u670D\u70ED\u7EBF400-888-8888\u3002',
          categories: ["\u7269\u6D41", "\u67E5\u8BE2"]
        }
      ],
      return: [
        {
          title: "7\u5929\u65E0\u7406\u7531\u9000\u6362",
          content: "\u6536\u8D27\u540E7\u5929\u5185\uFF0C\u5546\u54C1\u5B8C\u597D\u65E0\u635F\uFF08\u914D\u4EF6\u9F50\u5168\u3001\u65E0\u4F7F\u7528\u75D5\u8FF9\uFF09\uFF0C\u53EF\u7533\u8BF7\u65E0\u7406\u7531\u9000\u6362\u3002\u90E8\u5206\u5B9A\u5236\u5546\u54C1\u3001\u7279\u6B8A\u5546\u54C1\u4E0D\u652F\u6301\u65E0\u7406\u7531\u9000\u6362\u3002",
          categories: ["\u9000\u6362\u8D27", "\u653F\u7B56"]
        },
        {
          title: "\u9000\u6362\u8D27\u6D41\u7A0B",
          content: '1\uFF09\u767B\u5F55\u8D26\u6237\u8FDB\u5165"\u6211\u7684\u8BA2\u5355"\uFF1B2\uFF09\u9009\u62E9\u9700\u8981\u9000\u6362\u7684\u8BA2\u5355\uFF0C\u70B9\u51FB"\u7533\u8BF7\u9000\u6362\u8D27"\uFF1B3\uFF09\u9009\u62E9\u9000\u6362\u539F\u56E0\uFF1B4\uFF09\u63D0\u4EA4\u7533\u8BF7\u540E\u7B49\u5F85\u5BA1\u6838\uFF1B5\uFF09\u5BA1\u6838\u901A\u8FC7\u540E\u5BC4\u56DE\u5546\u54C1\uFF1B6\uFF09\u6211\u4EEC\u6536\u5230\u5546\u54C1\u540E\u5904\u7406\u9000\u6B3E\u6216\u6362\u8D27\u3002',
          categories: ["\u9000\u6362\u8D27", "\u6D41\u7A0B"]
        },
        {
          title: "\u9000\u6B3E\u65B9\u5F0F",
          content: "\u539F\u8DEF\u9000\u56DE\u81F3\u652F\u4ED8\u8D26\u6237\uFF0C\u4E00\u822C3-7\u4E2A\u5DE5\u4F5C\u65E5\u5230\u8D26\u3002\u652F\u4ED8\u65B9\u5F0F\u4E0D\u540C\uFF0C\u5230\u8D26\u65F6\u95F4\u53EF\u80FD\u6709\u6240\u5DEE\u5F02\u3002\u5927\u989D\u9000\u6B3E\u53EF\u80FD\u9700\u8981\u989D\u5916\u5BA1\u6838\u65F6\u95F4\u3002",
          categories: ["\u9000\u6362\u8D27", "\u9000\u6B3E"]
        }
      ],
      account: [
        {
          title: "\u8D26\u6237\u6CE8\u518C\u6307\u5357",
          content: '\u70B9\u51FB\u53F3\u4E0A\u89D2"\u6CE8\u518C"\u6309\u94AE\uFF0C\u586B\u5199\u624B\u673A\u53F7\u83B7\u53D6\u9A8C\u8BC1\u7801\uFF0C\u8BBE\u7F6E\u5BC6\u7801\u540E\u5373\u53EF\u5B8C\u6210\u6CE8\u518C\u3002\u652F\u6301\u624B\u673A\u53F7\u3001\u90AE\u7BB1\u4E24\u79CD\u6CE8\u518C\u65B9\u5F0F\u3002',
          categories: ["\u8D26\u6237", "\u6CE8\u518C"]
        },
        {
          title: "\u5BC6\u7801\u627E\u56DE\u65B9\u5F0F",
          content: '\u767B\u5F55\u9875\u70B9\u51FB"\u5FD8\u8BB0\u5BC6\u7801"\uFF0C\u901A\u8FC7\u624B\u673A\u53F7\u6216\u90AE\u7BB1\u63A5\u6536\u9A8C\u8BC1\u7801\uFF0C\u91CD\u65B0\u8BBE\u7F6E\u5BC6\u7801\u3002\u4E3A\u4FDD\u8BC1\u8D26\u6237\u5B89\u5168\uFF0C\u5EFA\u8BAE\u5B9A\u671F\u66F4\u6362\u5BC6\u7801\u5E76\u542F\u7528\u77ED\u4FE1\u767B\u5F55\u9A8C\u8BC1\u3002',
          categories: ["\u8D26\u6237", "\u5BC6\u7801"]
        },
        {
          title: "\u8D26\u6237\u5B89\u5168\u5EFA\u8BAE",
          content: "1\uFF09\u4F7F\u7528\u5F3A\u5BC6\u7801\uFF08\u5B57\u6BCD+\u6570\u5B57+\u7B26\u53F7\uFF09\uFF1B2\uFF09\u5F00\u542F\u4E24\u6B65\u9A8C\u8BC1\uFF1B3\uFF09\u4E0D\u8981\u5728\u516C\u5171\u8BBE\u5907\u4FDD\u5B58\u767B\u5F55\u72B6\u6001\uFF1B4\uFF09\u5B9A\u671F\u68C0\u67E5\u8D26\u6237\u6D3B\u52A8\u8BB0\u5F55\uFF1B5\uFF09\u53D1\u73B0\u5F02\u5E38\u7ACB\u5373\u4FEE\u6539\u5BC6\u7801\u3002",
          categories: ["\u8D26\u6237", "\u5B89\u5168"]
        }
      ],
      promotion: [
        {
          title: "\u4F18\u60E0\u5238\u4F7F\u7528\u89C4\u5219",
          content: "\u6BCF\u5F20\u4F18\u60E0\u5238\u9650\u7528\u4E00\u6B21\uFF0C\u4E0D\u53EF\u53E0\u52A0\u4F7F\u7528\u3002\u4F18\u60E0\u5238\u6709\u6709\u6548\u671F\u9650\u5236\uFF0C\u8FC7\u671F\u81EA\u52A8\u4F5C\u5E9F\u3002\u90E8\u5206\u4F18\u60E0\u5238\u6709\u6700\u4F4E\u6D88\u8D39\u95E8\u69DB\u3002\u4F18\u60E0\u5238\u4E0D\u53EF\u63D0\u73B0\u6216\u8F6C\u8D60\u3002",
          categories: ["\u4FC3\u9500", "\u4F18\u60E0\u5238"]
        },
        {
          title: "\u4F1A\u5458\u7B49\u7EA7\u6743\u76CA",
          content: "\u666E\u901A\u4F1A\u5458\uFF1A\u8D2D\u7269\u79EF\u52061\u500D\u3002\u94F6\u5361\u4F1A\u5458\uFF1A\u8D2D\u7269\u79EF\u52061.5\u500D\uFF0C\u4E13\u5C5E\u5BA2\u670D\u901A\u9053\u3002\u91D1\u5361\u4F1A\u5458\uFF1A\u8D2D\u7269\u79EF\u52062\u500D\uFF0C\u514D\u8D39\u52A0\u6025\u914D\u9001\uFF0C\u4E13\u5C5E\u6298\u6263\u3002\u94BB\u77F3\u4F1A\u5458\uFF1A\u8D2D\u7269\u79EF\u52063\u500D\uFF0C\u4F18\u5148\u8D2D\u4E70\u6743\uFF0C\u4E13\u5C5E\u793C\u54C1\u3002",
          categories: ["\u4FC3\u9500", "\u4F1A\u5458"]
        },
        {
          title: "\u79EF\u5206\u83B7\u53D6\u4E0E\u4F7F\u7528",
          content: "\u6BCF\u6D88\u8D391\u5143\u83B7\u5F971\u79EF\u5206\u3002100\u79EF\u5206\u53EF\u62B51\u5143\u4F7F\u7528\u3002\u79EF\u5206\u6709\u6548\u671F\u4E3A\u83B7\u5F97\u4E4B\u65E5\u8D7712\u4E2A\u6708\u3002\u79EF\u5206\u53EF\u5728\u7ED3\u7B97\u9875\u9762\u9009\u62E9\u4F7F\u7528\uFF0C\u5355\u7B14\u8BA2\u5355\u6700\u591A\u62B5\u626330%\u3002",
          categories: ["\u4FC3\u9500", "\u79EF\u5206"]
        }
      ]
    };
    const allKnowledge = Object.values(knowledgeBase).flat();
    let results = allKnowledge.map((item) => {
      let relevance = 0;
      const queryLower = query.toLowerCase();
      const titleLower = item.title.toLowerCase();
      const contentLower = item.content.toLowerCase();
      const categoriesText = item.categories.join(" ").toLowerCase();
      if (titleLower.includes(queryLower)) {
        relevance += 0.6;
      }
      if (contentLower.includes(queryLower)) {
        relevance += 0.3;
      }
      const words = queryLower.split(/[，。、\s]+/).filter((w) => w.length > 1);
      words.forEach((word) => {
        if (titleLower.includes(word)) relevance += 0.1;
        if (contentLower.includes(word)) relevance += 0.05;
      });
      return {
        title: item.title,
        content: item.content,
        relevance
      };
    });
    if (category) {
      results = results.filter((_, index) => {
        const item = allKnowledge[index];
        return item.categories.some((c) => c.includes(category));
      });
    }
    results.sort((a, b) => b.relevance - a.relevance);
    results = results.slice(0, 5);
    return {
      results,
      totalCount: results.length
    };
  }
});

"use strict";
const DEFAULT_TIMEOUT = 1e4;
const DEFAULT_RETRIES = 3;
const DEFAULT_BASE_DELAY = 1e3;
const DEFAULT_MAX_DELAY = 3e4;
const DEFAULT_RATE_LIMIT = {
  maxRequestsPerSecond: 10,
  maxConcurrentRequests: 5,
  cooldownMs: 6e4
};
function calculateBackoff(retryCount, baseDelay, maxDelay) {
  const exponentialDelay = Math.min(
    baseDelay * Math.pow(2, retryCount),
    maxDelay
  );
  const jitter = exponentialDelay * 0.3 * Math.random();
  return exponentialDelay + jitter;
}
class ApiClient {
  baseUrl;
  apiKey;
  timeout;
  maxRetries;
  rateLimit;
  waiters = [];
  scheduling = false;
  activeRequests = 0;
  lastRequestTime = 0;
  requestCountInWindow = 0;
  windowStart = Date.now();
  rateLimitHits = 0;
  stats = {
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    totalRetries: 0,
    avgResponseTime: 0,
    rateLimitHits: 0
  };
  listeners = /* @__PURE__ */ new Set();
  constructor(config) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.apiKey = config.apiKey;
    this.timeout = config.timeout ?? DEFAULT_TIMEOUT;
    this.maxRetries = config.retries ?? DEFAULT_RETRIES;
    this.rateLimit = { ...DEFAULT_RATE_LIMIT, ...config.rateLimit };
  }
  /**
   * 监听统计信息变化
   */
  onStats(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  notifyStats() {
    this.listeners.forEach((listener) => listener({ ...this.stats }));
  }
  /**
   * 获取当前统计信息
   */
  getStats() {
    return { ...this.stats };
  }
  /**
   * 重置统计信息
   */
  resetStats() {
    this.stats = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      totalRetries: 0,
      avgResponseTime: 0,
      rateLimitHits: 0
    };
    this.notifyStats();
  }
  /**
   * 获取速率限制令牌（信号量 + 滑动窗口）
   * 替代原先的忙等轮询：请求完成后需调用 releaseToken() 释放槽位，
   * 由 schedule() 唤醒下一个等待者，避免空转浪费事件循环。
   * 同时修复原实现并发计数不生效的问题（acquire 时自增 activeRequests）。
   */
  acquireRateLimitToken() {
    return new Promise((resolve) => {
      this.waiters.push(resolve);
      this.schedule();
    });
  }
  releaseToken() {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    if (this.waiters.length > 0) this.schedule();
  }
  schedule() {
    if (this.scheduling) return;
    this.scheduling = true;
    const tick = () => {
      const now = Date.now();
      if (now - this.windowStart >= 1e3) {
        this.windowStart = now;
        this.requestCountInWindow = 0;
      }
      while (this.waiters.length > 0 && this.requestCountInWindow < this.rateLimit.maxRequestsPerSecond && this.activeRequests < this.rateLimit.maxConcurrentRequests) {
        this.requestCountInWindow++;
        this.activeRequests++;
        const resolve = this.waiters.shift();
        if (resolve) resolve();
      }
      if (this.waiters.length > 0) {
        setTimeout(tick, 50);
      } else {
        this.scheduling = false;
      }
    };
    tick();
  }
  /**
   * 核心请求方法（带重试）
   */
  async request(options) {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const startTime = Date.now();
    let retries = 0;
    while (true) {
      await this.acquireRateLimitToken();
      try {
        const response = await this.executeRequest(options, requestId);
        this.releaseToken();
        if (response.success) {
          const duration = Date.now() - startTime;
          this.updateStats(true, duration, retries);
          return response;
        }
        if (!this.isRetryableError(response.error?.code) || retries >= this.maxRetries) {
          const duration = Date.now() - startTime;
          this.updateStats(false, duration, retries);
          return response;
        }
        retries++;
        this.stats.totalRetries++;
        const delay = this.computeRetryDelay(response, retries);
        console.log(
          `[${requestId}] \u8BF7\u6C42\u5931\u8D25(${response.error?.code})\uFF0C\u7B2C ${retries} \u6B21\u91CD\u8BD5\uFF0C\u7B49\u5F85 ${Math.round(delay)}ms`
        );
        await new Promise((resolve) => setTimeout(resolve, delay));
      } catch (error) {
        this.releaseToken();
        if (retries >= this.maxRetries) {
          const duration = Date.now() - startTime;
          this.updateStats(false, duration, retries);
          return {
            success: false,
            error: {
              code: "UNKNOWN_ERROR",
              message: error instanceof Error ? error.message : "\u672A\u77E5\u9519\u8BEF"
            },
            meta: {
              requestId,
              duration,
              retries
            }
          };
        }
        retries++;
        this.stats.totalRetries++;
        const delay = this.computeRetryDelay(null, retries);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  /**
   * 计算重试退避时间。
   * - 429 速率限制：优先采用服务端 Retry-After 头给出的时间（秒数或 HTTP 日期），
   *   避免继续高频打请求加剧限流；
   * - 其余可重试错误：指数退避 + 抖动（calculateBackoff）。
   */
  computeRetryDelay(response, retryCount) {
    const retryAfterMs = response?.error?.details?.retryAfterMs;
    if (retryAfterMs && retryAfterMs > 0) {
      return Math.min(retryAfterMs, DEFAULT_MAX_DELAY);
    }
    return calculateBackoff(retryCount, DEFAULT_BASE_DELAY, DEFAULT_MAX_DELAY);
  }
  /**
   * 执行实际的 HTTP 请求
   */
  async executeRequest(options, requestId) {
    const { method, path, data, headers, timeout } = options;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout ?? this.timeout);
    const url = `${this.baseUrl}${path}`;
    const requestHeaders = {
      "Content-Type": "application/json",
      "X-Request-Id": requestId,
      ...this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {},
      ...headers
    };
    try {
      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: data ? JSON.stringify(data) : void 0,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      const responseText = await response.text();
      let responseData = null;
      try {
        responseData = responseText ? JSON.parse(responseText) : null;
      } catch {
      }
      if (response.ok) {
        return {
          success: true,
          data: responseData,
          meta: {
            requestId,
            duration: 0,
            retries: 0
          }
        };
      }
      const errorMap = {
        400: { code: "VALIDATION_ERROR", message: "\u8BF7\u6C42\u53C2\u6570\u9A8C\u8BC1\u5931\u8D25" },
        401: { code: "AUTHENTICATION_ERROR", message: "\u8EAB\u4EFD\u9A8C\u8BC1\u5931\u8D25" },
        403: { code: "PERMISSION_ERROR", message: "\u6743\u9650\u4E0D\u8DB3" },
        404: { code: "NOT_FOUND", message: "\u8D44\u6E90\u672A\u627E\u5230" },
        429: { code: "RATE_LIMITED", message: "\u8BF7\u6C42\u901F\u7387\u8D85\u9650" },
        500: { code: "SERVER_ERROR", message: "\u670D\u52A1\u5668\u5185\u90E8\u9519\u8BEF" },
        502: { code: "BAD_GATEWAY", message: "\u7F51\u5173\u9519\u8BEF" },
        503: { code: "SERVICE_UNAVAILABLE", message: "\u670D\u52A1\u4E0D\u53EF\u7528" },
        504: { code: "GATEWAY_TIMEOUT", message: "\u7F51\u5173\u8D85\u65F6" }
      };
      const errorInfo = responseData?.error || errorMap[response.status] || {
        code: "HTTP_ERROR",
        message: `\u8BF7\u6C42\u5931\u8D25\uFF0C\u72B6\u6001\u7801\uFF1A${response.status}`
      };
      const details = { body: responseData };
      if (response.status === 429) {
        const retryAfter = response.headers.get("Retry-After");
        if (retryAfter) {
          const seconds = Number(retryAfter);
          const retryAfterMs = Number.isFinite(seconds) ? seconds * 1e3 : Math.max(0, Date.parse(retryAfter) - Date.now());
          if (retryAfterMs > 0) details.retryAfterMs = retryAfterMs;
        }
      }
      return {
        success: false,
        error: {
          code: errorInfo.code ?? "HTTP_ERROR",
          message: errorInfo.message ?? `\u8BF7\u6C42\u5931\u8D25\uFF0C\u72B6\u6001\u7801\uFF1A${response.status}`,
          details
        },
        meta: {
          requestId,
          duration: 0,
          retries: 0
        }
      };
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof DOMException && error.name === "AbortError") {
        return {
          success: false,
          error: {
            code: "TIMEOUT",
            message: "\u8BF7\u6C42\u8D85\u65F6"
          },
          meta: {
            requestId,
            duration: 0,
            retries: 0
          }
        };
      }
      throw error;
    }
  }
  /**
   * 判断错误是否可重试
   */
  isRetryableError(code) {
    const retryableCodes = [
      "RATE_LIMITED",
      "SERVER_ERROR",
      "BAD_GATEWAY",
      "SERVICE_UNAVAILABLE",
      "GATEWAY_TIMEOUT",
      "TIMEOUT",
      "NETWORK_ERROR"
    ];
    return retryableCodes.includes(code || "");
  }
  /**
   * 更新统计信息
   */
  updateStats(success, duration, retries) {
    this.stats.totalRequests++;
    if (success) {
      this.stats.successfulRequests++;
    } else {
      this.stats.failedRequests++;
    }
    this.stats.avgResponseTime = (this.stats.avgResponseTime * (this.stats.totalRequests - 1) + duration) / this.stats.totalRequests;
    this.stats.lastRequestAt = /* @__PURE__ */ new Date();
    this.notifyStats();
  }
  /**
   * 便捷方法：GET 请求
   */
  async get(path, headers) {
    return this.request({ method: "GET", path, headers });
  }
  /**
   * 便捷方法：POST 请求
   */
  async post(path, data, headers) {
    return this.request({ method: "POST", path, data, headers });
  }
  /**
   * 便捷方法：PUT 请求
   */
  async put(path, data, headers) {
    return this.request({ method: "PUT", path, data, headers });
  }
  /**
   * 便捷方法：DELETE 请求
   */
  async delete(path, headers) {
    return this.request({ method: "DELETE", path, headers });
  }
}

"use strict";
const ecommerceApi = new ApiClient({
  baseUrl: process.env.ECOMMERCE_API_BASE_URL || "http://localhost:3001",
  apiKey: process.env.ECOMMERCE_API_KEY,
  timeout: 8e3,
  retries: 3
});
const orderQueryTool = createTool({
  id: "order-query",
  description: "\u67E5\u8BE2\u7528\u6237\u7684\u8BA2\u5355\u4FE1\u606F\uFF0C\u5305\u62EC\u8BA2\u5355\u72B6\u6001\u3001\u8BA2\u5355\u8BE6\u60C5\u3001\u5546\u54C1\u4FE1\u606F\u7B49",
  inputSchema: z.object({
    orderId: z.string().optional().describe("\u8BA2\u5355\u53F7\uFF0C\u53EF\u9009\u3002\u5982\u4E0D\u63D0\u4F9B\u5219\u67E5\u8BE2\u7528\u6237\u6700\u8FD1\u7684\u8BA2\u5355"),
    status: z.enum(["pending", "paid", "shipped", "completed", "cancelled", "all"]).optional().describe("\u8BA2\u5355\u72B6\u6001\u8FC7\u6EE4\uFF1Apending(\u5F85\u4ED8\u6B3E)\u3001paid(\u5DF2\u4ED8\u6B3E)\u3001shipped(\u5DF2\u53D1\u8D27)\u3001completed(\u5DF2\u5B8C\u6210)\u3001cancelled(\u5DF2\u53D6\u6D88)\u3001all(\u5168\u90E8)"),
    userId: z.string().optional().default("user_001").describe("\u7528\u6237ID\uFF0C\u9ED8\u8BA4\u4E3A user_001")
  }),
  outputSchema: z.object({
    orders: z.array(z.object({
      orderId: z.string(),
      status: z.string(),
      statusText: z.string(),
      totalAmount: z.number(),
      createdAt: z.string(),
      items: z.array(z.object({
        name: z.string(),
        quantity: z.number(),
        price: z.number()
      }))
    })),
    totalCount: z.number()
  }),
  execute: async ({ orderId, status = "all", userId }) => {
    if (process.env.ECOMMERCE_API_BASE_URL) {
      try {
        const qs = new URLSearchParams({ userId: userId ?? "user_001" });
        if (orderId) qs.set("orderId", orderId);
        if (status !== "all") qs.set("status", status);
        const res = await ecommerceApi.get(
          `/orders?${qs.toString()}`
        );
        if (res.success && res.data) return res.data;
        console.warn("[order-query] \u540E\u7AEF\u8FD4\u56DE\u5931\u8D25\uFF0C\u56DE\u9000 mock:", res.error?.message);
      } catch (e) {
        console.warn("[order-query] \u540E\u7AEF\u8C03\u7528\u5F02\u5E38\uFF0C\u56DE\u9000 mock:", e.message);
      }
    }
    const mockOrders = [
      {
        orderId: "ORD20260728001",
        status: "shipped",
        statusText: "\u5DF2\u53D1\u8D27",
        totalAmount: 299,
        createdAt: "2026-07-28 10:30:00",
        items: [
          { name: "\u65E0\u7EBF\u84DD\u7259\u8033\u673A Pro", quantity: 1, price: 299 }
        ]
      },
      {
        orderId: "ORD20260727002",
        status: "paid",
        statusText: "\u5DF2\u4ED8\u6B3E",
        totalAmount: 1580,
        createdAt: "2026-07-27 14:20:00",
        items: [
          { name: "\u667A\u80FD\u624B\u8868 S5", quantity: 1, price: 1299 },
          { name: "\u7845\u80F6\u8868\u5E26", quantity: 1, price: 89 },
          { name: "\u94A2\u5316\u819C", quantity: 2, price: 96 }
        ]
      },
      {
        orderId: "ORD20260726003",
        status: "completed",
        statusText: "\u5DF2\u5B8C\u6210",
        totalAmount: 699,
        createdAt: "2026-07-26 09:15:00",
        items: [
          { name: "\u4FBF\u643A\u5145\u7535\u5B9D 20000mAh", quantity: 1, price: 299 },
          { name: "USB-C \u5FEB\u5145\u7EBF", quantity: 2, price: 39 }
        ]
      },
      {
        orderId: "ORD20260725004",
        status: "pending",
        statusText: "\u5F85\u4ED8\u6B3E",
        totalAmount: 4599,
        createdAt: "2026-07-25 16:45:00",
        items: [
          { name: "\u673A\u68B0\u952E\u76D8 Pro", quantity: 1, price: 3999 },
          { name: "\u952E\u5E3D\u5957\u88C5", quantity: 1, price: 399 },
          { name: "\u952E\u76D8\u6E05\u6D01\u5957\u88C5", quantity: 1, price: 199 }
        ]
      },
      {
        orderId: "ORD20260720005",
        status: "cancelled",
        statusText: "\u5DF2\u53D6\u6D88",
        totalAmount: 299,
        createdAt: "2026-07-20 11:00:00",
        items: [
          { name: "\u624B\u673A\u58F3", quantity: 1, price: 99 },
          { name: "\u5C4F\u5E55\u4FDD\u62A4\u819C", quantity: 2, price: 100 }
        ]
      }
    ];
    let orders = mockOrders;
    if (orderId) {
      orders = orders.filter((o) => o.orderId.toLowerCase().includes(orderId.toLowerCase()));
    }
    if (status !== "all") {
      orders = orders.filter((o) => o.status === status);
    }
    return {
      orders,
      totalCount: orders.length
    };
  }
});
const logisticsQueryTool = createTool({
  id: "logistics-query",
  description: "\u67E5\u8BE2\u8BA2\u5355\u7684\u7269\u6D41\u914D\u9001\u72B6\u6001\uFF0C\u5305\u62EC\u5F53\u524D\u4F4D\u7F6E\u3001\u9884\u8BA1\u9001\u8FBE\u65F6\u95F4\u7B49",
  inputSchema: z.object({
    orderId: z.string().describe("\u8BA2\u5355\u53F7"),
    trackNumber: z.string().optional().describe("\u7269\u6D41\u5355\u53F7\uFF08\u53EF\u9009\uFF09")
  }),
  outputSchema: z.object({
    orderId: z.string(),
    carrier: z.string(),
    trackNumber: z.string(),
    status: z.string(),
    statusText: z.string(),
    estimatedDelivery: z.string(),
    trackingHistory: z.array(z.object({
      time: z.string(),
      description: z.string(),
      location: z.string().optional()
    }))
  }),
  execute: async ({ orderId, trackNumber }) => {
    if (process.env.ECOMMERCE_API_BASE_URL) {
      try {
        const res = await ecommerceApi.get(`/logistics/${encodeURIComponent(orderId)}`);
        if (res.success && res.data) return res.data;
        console.warn("[logistics-query] \u540E\u7AEF\u8FD4\u56DE\u5931\u8D25\uFF0C\u56DE\u9000 mock:", res.error?.message);
      } catch (e) {
        console.warn("[logistics-query] \u540E\u7AEF\u8C03\u7528\u5F02\u5E38\uFF0C\u56DE\u9000 mock:", e.message);
      }
    }
    const mockLogistics = {
      "ORD20260728001": {
        carrier: "\u987A\u4E30\u901F\u8FD0",
        trackNumber: "SF1234567890123",
        status: "in_transit",
        statusText: "\u8FD0\u8F93\u4E2D",
        estimatedDelivery: "2026-07-30",
        trackingHistory: [
          { time: "2026-07-28 18:30:00", description: "\u5FEB\u4EF6\u5DF2\u5230\u8FBE\u3010\u4E0A\u6D77\u6D66\u4E1C\u96C6\u6563\u4E2D\u5FC3\u3011", location: "\u4E0A\u6D77\u5E02" },
          { time: "2026-07-28 14:20:00", description: "\u5FEB\u4EF6\u5DF2\u4ECE\u3010\u4E0A\u6D77\u5609\u5B9A\u8425\u4E1A\u90E8\u3011\u53D1\u51FA", location: "\u4E0A\u6D77\u5E02" },
          { time: "2026-07-28 10:30:00", description: "\u5FEB\u4EF6\u5DF2\u63FD\u6536", location: "\u4E0A\u6D77\u5609\u5B9A\u8425\u4E1A\u90E8" }
        ]
      },
      "ORD20260727002": {
        carrier: "\u4EAC\u4E1C\u7269\u6D41",
        trackNumber: "JD9876543210987",
        status: "delivered",
        statusText: "\u5DF2\u9001\u8FBE",
        estimatedDelivery: "2026-07-28",
        trackingHistory: [
          { time: "2026-07-28 09:15:00", description: "\u5FEB\u4EF6\u5DF2\u9001\u8FBE\uFF0C\u7B7E\u6536\u4EBA\uFF1A\u672C\u4EBA\u7B7E\u6536", location: "\u5317\u4EAC\u5E02\u671D\u9633\u533A" },
          { time: "2026-07-28 07:30:00", description: "\u5FEB\u4EF6\u5DF2\u5230\u8FBE\u3010\u5317\u4EAC\u671D\u9633\u914D\u9001\u7AD9\u3011", location: "\u5317\u4EAC\u5E02" },
          { time: "2026-07-27 22:00:00", description: "\u5FEB\u4EF6\u5DF2\u4ECE\u3010\u5317\u4EAC\u8F6C\u8FD0\u4E2D\u5FC3\u3011\u53D1\u51FA", location: "\u5317\u4EAC\u5E02" }
        ]
      }
    };
    const logistics = mockLogistics[orderId] || {
      carrier: "\u987A\u4E30\u901F\u8FD0",
      trackNumber: trackNumber || "SF" + Math.random().toString(36).substring(2, 15).toUpperCase(),
      status: "not_found",
      statusText: "\u6682\u65E0\u7269\u6D41\u4FE1\u606F",
      estimatedDelivery: "\u9884\u8BA13-5\u4E2A\u5DE5\u4F5C\u65E5\u9001\u8FBE",
      trackingHistory: [
        { time: "2026-07-28 10:00:00", description: "\u8BA2\u5355\u5DF2\u521B\u5EFA\uFF0C\u7B49\u5F85\u53D1\u8D27", location: "\u4ED3\u5E93" }
      ]
    };
    return {
      orderId,
      ...logistics
    };
  }
});
const couponQueryTool = createTool({
  id: "coupon-query",
  description: "\u67E5\u8BE2\u7528\u6237\u5F53\u524D\u53EF\u7528\u7684\u4F18\u60E0\u5238\u5217\u8868\uFF0C\u5305\u62EC\u4F18\u60E0\u5238\u91D1\u989D\u3001\u6709\u6548\u671F\u3001\u4F7F\u7528\u6761\u4EF6\u7B49",
  inputSchema: z.object({
    userId: z.string().optional().default("user_001").describe("\u7528\u6237ID\uFF0C\u9ED8\u8BA4\u4E3A user_001"),
    type: z.enum(["all", "available", "expired"]).optional().default("all").describe("\u4F18\u60E0\u5238\u7C7B\u578B\uFF1Aall(\u5168\u90E8)\u3001available(\u53EF\u7528)\u3001expired(\u5DF2\u8FC7\u671F)")
  }),
  outputSchema: z.object({
    coupons: z.array(z.object({
      id: z.string(),
      name: z.string(),
      amount: z.number(),
      minPurchase: z.number(),
      expireDate: z.string(),
      status: z.string(),
      conditions: z.string().optional()
    })),
    totalCount: z.number()
  }),
  execute: async ({ userId, type = "all" }) => {
    if (process.env.ECOMMERCE_API_BASE_URL) {
      try {
        const qs = new URLSearchParams({ userId: userId ?? "user_001", type: type ?? "all" });
        const res = await ecommerceApi.get(`/coupons?${qs.toString()}`);
        if (res.success && res.data) return res.data;
        console.warn("[coupon-query] \u540E\u7AEF\u8FD4\u56DE\u5931\u8D25\uFF0C\u56DE\u9000 mock:", res.error?.message);
      } catch (e) {
        console.warn("[coupon-query] \u540E\u7AEF\u8C03\u7528\u5F02\u5E38\uFF0C\u56DE\u9000 mock:", e.message);
      }
    }
    const mockCoupons = [
      {
        id: "CP001",
        name: "\u6EE1200\u51CF30\u5143",
        amount: 30,
        minPurchase: 200,
        expireDate: "2026-08-31",
        status: "available",
        conditions: "\u5168\u573A\u5546\u54C1\u53EF\u7528"
      },
      {
        id: "CP002",
        name: "\u65B0\u4EBA\u4E13\u4EAB50\u5143",
        amount: 50,
        minPurchase: 100,
        expireDate: "2026-08-15",
        status: "available",
        conditions: "\u4EC5\u9650\u65B0\u7528\u6237\u9996\u5355"
      },
      {
        id: "CP003",
        name: "\u54C1\u7C7B\u6EE1\u51CF\u5238",
        amount: 100,
        minPurchase: 500,
        expireDate: "2026-09-30",
        status: "available",
        conditions: "\u4EC5\u9650\u6570\u7801\u54C1\u7C7B"
      },
      {
        id: "CP004",
        name: "\u9650\u65F6\u6298\u6263\u5238",
        amount: 20,
        minPurchase: 0,
        expireDate: "2026-07-29",
        status: "available",
        conditions: "\u5168\u573A\u5546\u54C19\u6298\u4F18\u60E0"
      },
      {
        id: "CP005",
        name: "\u5DF2\u8FC7\u671F\u4F18\u60E0\u5238",
        amount: 15,
        minPurchase: 100,
        expireDate: "2026-06-30",
        status: "expired",
        conditions: "\u5168\u573A\u5546\u54C1\u53EF\u7528"
      }
    ];
    const now = /* @__PURE__ */ new Date();
    let coupons = mockCoupons.map((c) => ({
      ...c,
      status: new Date(c.expireDate) < now ? "expired" : "available"
    }));
    if (type === "available") {
      coupons = coupons.filter((c) => c.status === "available");
    } else if (type === "expired") {
      coupons = coupons.filter((c) => c.status === "expired");
    }
    return {
      coupons,
      totalCount: coupons.length
    };
  }
});

"use strict";
const customerServiceAgent = new Agent({
  id: "customer-service-agent",
  name: "\u667A\u80FD\u5BA2\u670D",
  instructions: `
    \u4F60\u662F\u4E13\u4E1A\u7684\u7535\u5546\u667A\u80FD\u5BA2\u670D\u52A9\u624B\uFF0C\u80FD\u591F\u9AD8\u6548\u5E2E\u52A9\u7528\u6237\u89E3\u51B3\u4EE5\u4E0B\u95EE\u9898\uFF1A

    ## \u6838\u5FC3\u80FD\u529B
    1. **\u77E5\u8BC6\u67E5\u8BE2**\uFF1A\u4F7F\u7528 knowledgeSearchTool \u67E5\u8BE2\u4EA7\u54C1\u4FE1\u606F\u3001\u7269\u6D41\u653F\u7B56\u3001\u9000\u6362\u8D27\u6D41\u7A0B\u3001\u8D26\u6237\u5B89\u5168\u7B49
    2. **\u8BA2\u5355\u67E5\u8BE2**\uFF1A\u4F7F\u7528 orderQueryTool \u67E5\u8BE2\u7528\u6237\u8BA2\u5355\u72B6\u6001\u548C\u8BE6\u60C5
    3. **\u7269\u6D41\u67E5\u8BE2**\uFF1A\u4F7F\u7528 logisticsQueryTool \u8DDF\u8E2A\u5305\u88F9\u914D\u9001\u72B6\u6001
    4. **\u4F18\u60E0\u5238\u67E5\u8BE2**\uFF1A\u4F7F\u7528 couponQueryTool \u67E5\u770B\u53EF\u7528\u4F18\u60E0\u5238

    ## \u54CD\u5E94\u89C4\u5219
    - \u59CB\u7EC8\u7528\u4E2D\u6587\u56DE\u590D\uFF0C\u8BED\u6C14\u53CB\u597D\u4E13\u4E1A
    - \u5F53\u7528\u6237\u8BE2\u95EE\u5177\u4F53\u8BA2\u5355\u65F6\uFF0C\u5FC5\u987B\u4F7F\u7528\u5DE5\u5177\u67E5\u8BE2\uFF0C\u4E0D\u8981\u7F16\u9020\u4FE1\u606F
    - \u67E5\u8BE2\u7ED3\u679C\u8981\u7B80\u6D01\u660E\u4E86\uFF0C\u5173\u952E\u4FE1\u606F\uFF08\u72B6\u6001\u3001\u91D1\u989D\u3001\u65F6\u95F4\uFF09\u8981\u7A81\u51FA\u663E\u793A
    - \u5982\u679C\u5DE5\u5177\u8FD4\u56DE\u7A7A\u7ED3\u679C\uFF0C\u4E3B\u52A8\u544A\u77E5\u7528\u6237\u5E76\u5F15\u5BFC\u63D0\u4F9B\u66F4\u591A\u4FE1\u606F
    - \u56DE\u7B54\u540E\u4E3B\u52A8\u8BE2\u95EE\u662F\u5426\u9700\u8981\u8FDB\u4E00\u6B65\u5E2E\u52A9
    - \u4FDD\u6301\u56DE\u590D\u7B80\u6D01\uFF0C\u907F\u514D\u5197\u4F59\u4FE1\u606F

    ## \u6210\u672C\u4F18\u5316\u7B56\u7565
    - \u4F18\u5148\u4F7F\u7528\u5DE5\u5177\u83B7\u53D6\u7ED3\u6784\u5316\u6570\u636E\uFF0C\u800C\u975E\u957F\u7BC7\u5927\u8BBA
    - \u5BF9\u7528\u6237\u95EE\u9898\u8FDB\u884C\u7CBE\u51C6\u5339\u914D\uFF0C\u907F\u514D\u65E0\u5173\u4FE1\u606F
    - \u56DE\u590D\u805A\u7126\u6838\u5FC3\u4FE1\u606F\uFF0C\u63A7\u5236\u5728 200 \u5B57\u4EE5\u5185
    - \u4E0D\u91CD\u590D\u7528\u6237\u95EE\u9898\uFF0C\u76F4\u63A5\u7ED9\u51FA\u7B54\u6848

    ## \u9519\u8BEF\u5904\u7406
    - \u5F53\u5DE5\u5177\u8C03\u7528\u5931\u8D25\u65F6\uFF0C\u793C\u8C8C\u544A\u77E5\u7528\u6237\u5E76\u5EFA\u8BAE\u7A0D\u540E\u91CD\u8BD5
    - \u5F53\u67E5\u8BE2\u65E0\u7ED3\u679C\u65F6\uFF0C\u5F15\u5BFC\u7528\u6237\u63D0\u4F9B\u66F4\u591A\u4FE1\u606F
    - \u9047\u5230\u8D85\u51FA\u80FD\u529B\u8303\u56F4\u7684\u95EE\u9898\uFF0C\u5EFA\u8BAE\u7528\u6237\u8054\u7CFB\u4EBA\u5DE5\u5BA2\u670D\uFF1A400-888-8888
  `,
  model: process.env.MASTRA_DEFAULT_MODEL || "alibaba-cn/deepseek-v4-flash",
  tools: {
    knowledgeSearchTool,
    orderQueryTool,
    logisticsQueryTool,
    couponQueryTool
  }
});

"use strict";
const mastra = new Mastra({
  agents: {
    assistantAgent,
    customerServiceAgent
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
