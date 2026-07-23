import { createTool } from '@mastra/core/tools';
import { z } from 'zod';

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

export { calculatorTool };
