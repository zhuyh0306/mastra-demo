import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { ecommerceApi } from '../services/ecommerce-api';

/**
 * api-health 工具：返回电商后端 API 的实时健康与监控指标。
 *
 * 用途：
 * - 让智能客服（或运维）随时判断后端是否可用、是否需要切回 mock
 * - 暴露熔断器状态、各接口延迟(p95/p99)、错误码分布等观测数据
 */
export const apiHealthTool = createTool({
  id: 'api-health',
  description:
    '查看电商后端 API 的实时健康与监控指标：请求量、成功率、失败率、限流次数、熔断器状态(CLOSED/OPEN/HALF_OPEN)、各接口延迟(p95/p99)、错误码分布等。当工具调用异常或想确认后端可用性时调用。',
  inputSchema: z.object({}),
  outputSchema: z.object({
    healthy: z.boolean(),
    circuitState: z.string(),
    summary: z.string(),
    metrics: z.any(),
  }),
  execute: async () => {
    const m = ecommerceApi.getMetrics();
    const total = m.totalRequests;
    const failureRate = total > 0 ? m.failedRequests / total : 0;
    const healthy =
      m.circuitBreaker.state !== 'OPEN' && (total === 0 || failureRate < 0.5);

    const summary =
      `熔断器=${m.circuitBreaker.state}` +
      `, 总请求=${total}` +
      `, 成功=${m.successfulRequests}` +
      `, 失败=${m.failedRequests}` +
      `, 限流=${m.rateLimitedRequests}` +
      `, 短路=${m.circuitShortCircuits}` +
      `, 进行中=${m.activeRequests}` +
      `, p95=${Math.round(m.p95LatencyMs)}ms` +
      `, p99=${Math.round(m.p99LatencyMs)}ms`;

    return { healthy, circuitState: m.circuitBreaker.state, summary, metrics: m };
  },
});
