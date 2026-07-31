import { ApiClient } from './api-client';

/**
 * 电商后端 API 单例客户端。
 *
 * 抽成单例的好处：
 * - 所有 ecommerce 工具共享同一套限流/熔断状态与监控指标
 * - metrics-server 与 api-health 工具可直接复用同一实例，指标不割裂
 *
 * 地址通过 ECOMMERCE_API_BASE_URL 指定（nest-server，默认 :3001）。
 */
export const ecommerceApi = new ApiClient({
  baseUrl: process.env.ECOMMERCE_API_BASE_URL || 'http://localhost:3001',
  apiKey: process.env.ECOMMERCE_API_KEY,
  timeout: 8000,
  retries: 3,
  rateLimit: {
    maxRequestsPerSecond: 10,
    maxConcurrentRequests: 5,
  },
  circuitBreaker: {
    enabled: true,
    failureThreshold: 5,
    resetTimeoutMs: 30000,
    halfOpenMaxRequests: 3,
  },
});
