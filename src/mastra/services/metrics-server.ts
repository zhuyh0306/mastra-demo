import { createServer, IncomingMessage, ServerResponse } from 'http';
import { ApiClient } from './api-client';

/**
 * 启动一个轻量 /metrics HTTP 端点，暴露 ApiClient 的实时监控指标。
 *
 * - GET /metrics            -> JSON 格式指标（默认）
 * - GET /metrics?format=prom -> 简单的 Prometheus 文本格式
 *
 * 端口由 METRICS_PORT 控制，默认 9090；设置 ENABLE_METRICS=false 可关闭。
 */
export function startMetricsServer(
  apiClient: ApiClient,
  port: number = Number(process.env.METRICS_PORT) || 9090,
): void {
  if (process.env.ENABLE_METRICS === 'false') {
    return;
  }

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    if (!req.url || req.url.split('?')[0] !== '/metrics') {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }

    const metrics = apiClient.getMetrics();
    const format = (req.url.split('?')[1] || '').includes('format=prom')
      ? 'prom'
      : 'json';

    if (format === 'prom') {
      res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
      res.end(toPrometheus(metrics));
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(metrics, null, 2));
  });

  server.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`[metrics] /metrics 已启动: http://localhost:${port}/metrics`);
  });
}

function toPrometheus(m: ReturnType<ApiClient['getMetrics']>): string {
  const lines: string[] = [];
  const cb = m.circuitBreaker;
  lines.push(
    `# HELP ecommerce_requests_total 总请求数`,
    `# TYPE ecommerce_requests_total counter`,
    `ecommerce_requests_total ${m.totalRequests}`,
    `# HELP ecommerce_requests_success 成功请求数`,
    `# TYPE ecommerce_requests_success counter`,
    `ecommerce_requests_success ${m.successfulRequests}`,
    `# HELP ecommerce_requests_failed 失败请求数`,
    `# TYPE ecommerce_requests_failed counter`,
    `ecommerce_requests_failed ${m.failedRequests}`,
    `# HELP ecommerce_requests_ratelimited 被限流请求数`,
    `# TYPE ecommerce_requests_ratelimited counter`,
    `ecommerce_requests_ratelimited ${m.rateLimitedRequests}`,
    `# HELP ecommerce_circuit_short_circuits 熔断短路次数`,
    `# TYPE ecommerce_circuit_short_circuits counter`,
    `ecommerce_circuit_short_circuits ${m.circuitShortCircuits}`,
    `# HELP ecommerce_active_requests 当前进行中请求数`,
    `# TYPE ecommerce_active_requests gauge`,
    `ecommerce_active_requests ${m.activeRequests}`,
    `# HELP ecommerce_latency_ms 请求延迟(毫秒)`,
    `# TYPE ecommerce_latency_ms gauge`,
    `ecommerce_latency_avg_ms ${Math.round(m.avgLatencyMs)}`,
    `ecommerce_latency_p95_ms ${Math.round(m.p95LatencyMs)}`,
    `ecommerce_latency_p99_ms ${Math.round(m.p99LatencyMs)}`,
    `# HELP ecommerce_circuit_state 熔断器状态(0=CLOSED,1=OPEN,2=HALF_OPEN)`,
    `# TYPE ecommerce_circuit_state gauge`,
    `ecommerce_circuit_state ${cb.state === 'CLOSED' ? 0 : cb.state === 'OPEN' ? 1 : 2}`,
    `# HELP ecommerce_circuit_opened_total 熔断打开累计次数`,
    `# TYPE ecommerce_circuit_opened_total counter`,
    `ecommerce_circuit_opened_total ${cb.openedCount}`,
  );

  for (const ep of m.endpoints) {
    const label = `path="${ep.path}"`;
    lines.push(
      `ecommerce_endpoint_requests_total{${label}} ${ep.totalRequests}`,
      `ecommerce_endpoint_success{${label}} ${ep.successfulRequests}`,
      `ecommerce_endpoint_failed{${label}} ${ep.failedRequests}`,
      `ecommerce_endpoint_p95_ms{${label}} ${Math.round(ep.p95LatencyMs)}`,
      `ecommerce_endpoint_p99_ms{${label}} ${Math.round(ep.p99LatencyMs)}`,
    );
  }

  return lines.join('\n') + '\n';
}
