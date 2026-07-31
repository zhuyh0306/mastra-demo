/**
 * ApiClient —— 面向 LLM 场景的 API 封装客户端
 *
 * 设计目标：在高并发调用下保护后端、节省 Token、并暴露可观测指标。
 *
 * 能力：
 * 1. 信号量并发控制 + 滑动窗口限流（避免打爆后端）
 * 2. 熔断（Circuit Breaker）：后端持续故障时快速失败，不再浪费重试/Token
 * 3. 智能重试：尊重 429 的 Retry-After，其余按指数退避
 * 4. JSON 容错解析
 * 5. 细粒度监控指标：总量/成功率/失败率/限流次数/熔断状态/各接口延迟(p95/p99)/错误码分布
 */

export interface ApiClientConfig {
  baseUrl: string;
  apiKey?: string;
  timeout?: number;
  retries?: number;
  rateLimit?: {
    maxRequestsPerSecond?: number;
    maxConcurrentRequests?: number;
  };
  circuitBreaker?: {
    enabled?: boolean;
    /** 连续失败达到该次数则熔断打开，默认 5 */
    failureThreshold?: number;
    /** 打开后多久进入半开探测，默认 30000ms */
    resetTimeoutMs?: number;
    /** 半开状态下允许的探测请求数，默认 3 */
    halfOpenMaxRequests?: number;
  };
}

export interface RateLimitConfig {
  maxRequestsPerSecond: number;
  maxConcurrentRequests: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  status: number;
  data: T | null;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
    details?: Record<string, unknown>;
  };
  duration: number;
  retries: number;
}

export interface ApiClientError {
  code: string;
  message: string;
  retryable: boolean;
  details?: Record<string, unknown>;
}

export interface EndpointMetrics {
  path: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  rateLimitedRequests: number;
  circuitShortCircuits: number;
  retries: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  minLatencyMs: number;
  maxLatencyMs: number;
  errorCodes: Record<string, number>;
}

export interface ApiStats {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  rateLimitedRequests: number;
  circuitShortCircuits: number;
  retries: number;
  activeRequests: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  minLatencyMs: number;
  maxLatencyMs: number;
  errorCodes: Record<string, number>;
  endpoints: EndpointMetrics[];
  circuitBreaker: {
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
    failures: number;
    openedCount: number;
    resetTimeoutMs: number;
    failureThreshold: number;
    halfOpenMaxRequests: number;
    remainingOpenMs: number;
  };
  windowStart: number;
  generatedAt: number;
}

type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

/**
 * 这些错误码代表「后端/基础设施故障」，会触发熔断计数；
 * 4xx 客户端错误（含 429 限流）不属于后端健康问题，不计入熔断。
 */
const CIRCUIT_BREAKING_CODES = new Set<string>([
  'SERVER_ERROR',
  'BAD_GATEWAY',
  'SERVICE_UNAVAILABLE',
  'GATEWAY_TIMEOUT',
  'NETWORK_ERROR',
  'TIMEOUT',
  'INTERNAL',
]);

interface EndpointStat {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  rateLimitedRequests: number;
  circuitShortCircuits: number;
  retries: number;
  latencies: number[];
  errorCodes: Record<string, number>;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly rateLimit: RateLimitConfig;
  private readonly cb: {
    enabled: boolean;
    failureThreshold: number;
    resetTimeoutMs: number;
    halfOpenMaxRequests: number;
  };

  // 限流信号量
  private activeRequests = 0;
  private requestCountInWindow = 0;
  private windowStart = Date.now();
  private waiters: Array<() => void> = [];
  private scheduling = false;

  // 熔断状态
  private cbState: CircuitState = 'CLOSED';
  private cbFailures = 0;
  private cbOpenedAt = 0;
  private cbHalfOpenInflight = 0;
  private cbHalfOpenAllowed = 0;
  private cbTotalOpened = 0;

  // 指标
  private totalRequests = 0;
  private successfulRequests = 0;
  private failedRequests = 0;
  private rateLimitedRequests = 0;
  private circuitShortCircuits = 0;
  private retriesCount = 0;
  private latencies: number[] = [];
  private errorCodes: Record<string, number> = {};
  private endpointStats: Map<string, EndpointStat> = new Map();

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.apiKey = config.apiKey;
    this.timeout = config.timeout ?? 8000;
    this.retries = config.retries ?? 3;
    this.rateLimit = {
      maxRequestsPerSecond:
        config.rateLimit?.maxRequestsPerSecond ?? 10,
      maxConcurrentRequests:
        config.rateLimit?.maxConcurrentRequests ?? 5,
    };
    this.cb = {
      enabled: config.circuitBreaker?.enabled ?? true,
      failureThreshold: config.circuitBreaker?.failureThreshold ?? 5,
      resetTimeoutMs: config.circuitBreaker?.resetTimeoutMs ?? 30000,
      halfOpenMaxRequests:
        config.circuitBreaker?.halfOpenMaxRequests ?? 3,
    };
  }

  // ===================== 熔断器 =====================

  private circuitBefore(path: string): { shortCircuit: boolean; path: string } {
    if (!this.cb.enabled) return { shortCircuit: false, path };
    const now = Date.now();

    if (this.cbState === 'OPEN') {
      if (now - this.cbOpenedAt >= this.cb.resetTimeoutMs) {
        // 进入半开探测
        this.cbState = 'HALF_OPEN';
        this.cbHalfOpenInflight = 0;
        this.cbHalfOpenAllowed = this.cb.halfOpenMaxRequests;
      } else {
        return { shortCircuit: true, path };
      }
    }

    if (this.cbState === 'HALF_OPEN') {
      if (this.cbHalfOpenInflight >= this.cbHalfOpenAllowed) {
        return { shortCircuit: true, path };
      }
      this.cbHalfOpenInflight++;
    }

    return { shortCircuit: false, path };
  }

  private circuitAfter(success: boolean, code: string): void {
    if (!this.cb.enabled) return;

    if (success) {
      if (this.cbState === 'HALF_OPEN') {
        // 探测成功 -> 关闭熔断
        this.cbState = 'CLOSED';
        this.cbFailures = 0;
        this.cbHalfOpenInflight = 0;
      } else if (this.cbState === 'CLOSED') {
        this.cbFailures = 0;
      }
      return;
    }

    if (this.cbState === 'HALF_OPEN') {
      // 探测失败 -> 立即重新打开
      this.cbState = 'OPEN';
      this.cbOpenedAt = Date.now();
      this.cbHalfOpenInflight = 0;
      this.cbTotalOpened++;
      return;
    }

    if (this.cbState === 'CLOSED' && CIRCUIT_BREAKING_CODES.has(code)) {
      this.cbFailures++;
      if (this.cbFailures >= this.cb.failureThreshold) {
        this.cbState = 'OPEN';
        this.cbOpenedAt = Date.now();
        this.cbTotalOpened++;
        this.cbFailures = 0;
      }
    }
  }

  // ===================== 限流信号量 =====================

  private acquireRateLimitToken(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.waiters.push(resolve);
      this.schedule();
    });
  }

  private releaseToken(): void {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    if (this.waiters.length > 0) this.schedule();
  }

  private schedule(): void {
    if (this.scheduling) return;
    this.scheduling = true;

    const tick = () => {
      const now = Date.now();
      if (now - this.windowStart >= 1000) {
        this.windowStart = now;
        this.requestCountInWindow = 0;
      }
      while (
        this.waiters.length > 0 &&
        this.requestCountInWindow < this.rateLimit.maxRequestsPerSecond &&
        this.activeRequests < this.rateLimit.maxConcurrentRequests
      ) {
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

  // ===================== 重试退避 =====================

  private calculateBackoff(attempt: number, base = 1000): number {
    return Math.min(30000, base * Math.pow(2, attempt - 1));
  }

  private parseRetryAfter(value: string | null): number | null {
    if (!value) return null;
    const seconds = Number(value);
    if (!Number.isNaN(seconds)) return seconds * 1000;
    const date = Date.parse(value);
    if (!Number.isNaN(date)) {
      const delta = date - Date.now();
      return delta > 0 ? delta : null;
    }
    return null;
  }

  private computeRetryDelay(response: ApiResponse | null, attempt: number): number {
    if (response && !response.success && response.error?.code === 'RATE_LIMITED') {
      const retryAfter = response.error.details?.retryAfterMs;
      if (typeof retryAfter === 'number' && retryAfter > 0) return retryAfter;
      const header = (response.error.details?.retryAfterHeader as string) ?? null;
      const parsed = this.parseRetryAfter(header);
      if (parsed != null) return parsed;
    }
    return this.calculateBackoff(attempt);
  }

  private isRetryable(error?: ApiClientError): boolean {
    if (!error) return false;
    if (error.code === 'RATE_LIMITED') return true;
    if (error.retryable) return true;
    if (
      error.code === 'SERVER_ERROR' ||
      error.code === 'BAD_GATEWAY' ||
      error.code === 'SERVICE_UNAVAILABLE' ||
      error.code === 'GATEWAY_TIMEOUT' ||
      error.code === 'NETWORK_ERROR' ||
      error.code === 'TIMEOUT'
    ) {
      return true;
    }
    return false;
  }

  // ===================== 指标 =====================

  private pushLatency(arr: number[], v: number): void {
    arr.push(v);
    if (arr.length > 1000) arr.shift();
  }

  private percentile(arr: number[], p: number): number {
    if (arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return sorted[idx];
  }

  private latencyStats(arr: number[]) {
    if (arr.length === 0) {
      return { avg: 0, p95: 0, p99: 0, min: 0, max: 0 };
    }
    const sum = arr.reduce((a, b) => a + b, 0);
    return {
      avg: sum / arr.length,
      p95: this.percentile(arr, 95),
      p99: this.percentile(arr, 99),
      min: Math.min(...arr),
      max: Math.max(...arr),
    };
  }

  private record(
    path: string,
    opts: {
      success: boolean;
      latencyMs: number;
      code: string | null;
      retries: number;
      shortCircuit?: boolean;
    },
  ): void {
    const clean = path.split('?')[0];
    this.totalRequests++;
    this.pushLatency(this.latencies, opts.latencyMs);
    this.retriesCount += opts.retries;

    if (opts.shortCircuit) {
      this.circuitShortCircuits++;
    } else if (opts.success) {
      this.successfulRequests++;
    } else {
      this.failedRequests++;
      if (opts.code) {
        this.errorCodes[opts.code] = (this.errorCodes[opts.code] ?? 0) + 1;
      }
    }
    if (opts.code === 'RATE_LIMITED') this.rateLimitedRequests++;

    let ep = this.endpointStats.get(clean);
    if (!ep) {
      ep = {
        totalRequests: 0,
        successfulRequests: 0,
        failedRequests: 0,
        rateLimitedRequests: 0,
        circuitShortCircuits: 0,
        retries: 0,
        latencies: [],
        errorCodes: {},
      };
      this.endpointStats.set(clean, ep);
    }
    ep.totalRequests++;
    this.pushLatency(ep.latencies, opts.latencyMs);
    ep.retries += opts.retries;
    if (opts.shortCircuit) {
      ep.circuitShortCircuits++;
    } else if (opts.success) {
      ep.successfulRequests++;
    } else {
      ep.failedRequests++;
      if (opts.code) {
        ep.errorCodes[opts.code] = (ep.errorCodes[opts.code] ?? 0) + 1;
      }
    }
    if (opts.code === 'RATE_LIMITED') ep.rateLimitedRequests++;
  }

  getMetrics(): ApiStats {
    const overall = this.latencyStats(this.latencies);
    const endpoints: EndpointMetrics[] = Array.from(
      this.endpointStats.entries(),
    ).map(([path, ep]) => {
      const ls = this.latencyStats(ep.latencies);
      return {
        path,
        totalRequests: ep.totalRequests,
        successfulRequests: ep.successfulRequests,
        failedRequests: ep.failedRequests,
        rateLimitedRequests: ep.rateLimitedRequests,
        circuitShortCircuits: ep.circuitShortCircuits,
        retries: ep.retries,
        avgLatencyMs: ls.avg,
        p95LatencyMs: ls.p95,
        p99LatencyMs: ls.p99,
        minLatencyMs: ls.min,
        maxLatencyMs: ls.max,
        errorCodes: ep.errorCodes,
      };
    });

    return {
      totalRequests: this.totalRequests,
      successfulRequests: this.successfulRequests,
      failedRequests: this.failedRequests,
      rateLimitedRequests: this.rateLimitedRequests,
      circuitShortCircuits: this.circuitShortCircuits,
      retries: this.retriesCount,
      activeRequests: this.activeRequests,
      avgLatencyMs: overall.avg,
      p95LatencyMs: overall.p95,
      p99LatencyMs: overall.p99,
      minLatencyMs: overall.min,
      maxLatencyMs: overall.max,
      errorCodes: this.errorCodes,
      endpoints,
      circuitBreaker: {
        state: this.cbState,
        failures: this.cbFailures,
        openedCount: this.cbTotalOpened,
        resetTimeoutMs: this.cb.resetTimeoutMs,
        failureThreshold: this.cb.failureThreshold,
        halfOpenMaxRequests: this.cb.halfOpenMaxRequests,
        remainingOpenMs:
          this.cbState === 'OPEN'
            ? Math.max(0, this.cb.resetTimeoutMs - (Date.now() - this.cbOpenedAt))
            : 0,
      },
      windowStart: this.windowStart,
      generatedAt: Date.now(),
    };
  }

  /** 兼容旧调用方 */
  getStats(): ApiStats {
    return this.getMetrics();
  }

  // ===================== 请求 =====================

  /** GET 便捷方法（供 ecommerce-tools 等使用） */
  get<T = unknown>(
    path: string,
    params?: Record<string, string>,
  ): Promise<ApiResponse<T>> {
    return this.request<T>('GET', path, { params });
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options: { headers?: Record<string, string>; params?: Record<string, string> } = {},
  ): Promise<ApiResponse<T>> {
    const start = Date.now();

    // 1) 熔断前置检查（可能快速失败）
    const gate = this.circuitBefore(path);
    if (gate.shortCircuit) {
      const latencyMs = Date.now() - start;
      this.record(path, {
        success: false,
        latencyMs,
        code: 'CIRCUIT_OPEN',
        retries: 0,
        shortCircuit: true,
      });
      return {
        success: false,
        status: 0,
        data: null,
        error: {
          code: 'CIRCUIT_OPEN',
          message: '熔断器已打开，请求被快速失败（后端可能不可用，稍后自动探测恢复）',
          retryable: false,
        },
        duration: latencyMs,
        retries: 0,
      };
    }

    // 2) 限流信号量
    await this.acquireRateLimitToken();

    let lastResponse: ApiResponse<T> | null = null;
    let attempt = 0;
    let success = false;
    let finalCode: string | null = null;

    try {
      while (attempt <= this.retries) {
        const response = await this.executeRequest<T>(method, path, options);
        lastResponse = response;
        if (response.success || !this.isRetryable(response.error)) {
          success = response.success;
          finalCode = response.success
            ? 'OK'
            : (response.error?.code ?? 'HTTP_ERROR');
          break;
        }
        attempt++;
        if (attempt <= this.retries) {
          const delay = this.computeRetryDelay(response, attempt);
          if (delay > 0) await this.sleep(delay);
        }
      }
    } catch (error) {
      lastResponse = {
        success: false,
        status: 0,
        data: null,
        error: {
          code: 'NETWORK_ERROR',
          message: error instanceof Error ? error.message : '网络请求异常',
          retryable: true,
        },
        duration: Date.now() - start,
        retries: attempt,
      };
      finalCode = 'NETWORK_ERROR';
    } finally {
      this.releaseToken();
    }

    const latencyMs = Date.now() - start;
    this.record(path, {
      success,
      latencyMs,
      code: success ? null : finalCode,
      retries: attempt,
    });
    this.circuitAfter(success, success ? 'OK' : (finalCode ?? 'HTTP_ERROR'));

    return lastResponse!;
  }

  private async executeRequest<T>(
    method: string,
    path: string,
    options: { headers?: Record<string, string>; params?: Record<string, string> },
  ): Promise<ApiResponse<T>> {
    const url = new URL(this.baseUrl + path);
    if (options.params) {
      Object.entries(options.params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const headers: Record<string, string> = { ...options.headers };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const start = Date.now();

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      let response: Response;
      try {
        response = await fetch(url.toString(), {
          method: method.toUpperCase(),
          headers,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      const duration = Date.now() - start;
      const responseText = await response.text();
      let responseData: unknown = null;
      if (responseText) {
        try {
          responseData = JSON.parse(responseText);
        } catch {
          responseData = responseText;
        }
      }

      if (response.ok) {
        return {
          success: true,
          status: response.status,
          data: responseData as T,
          duration,
          retries: 0,
        };
      }

      // 错误分支
      let errorCode = 'HTTP_ERROR';
      let retryable = false;
      const details: Record<string, unknown> = {};

      if (response.status === 429) {
        errorCode = 'RATE_LIMITED';
        retryable = true;
        const retryAfterHeader = response.headers.get('Retry-After');
        details.retryAfterHeader = retryAfterHeader;
        const retryAfterMs = this.parseRetryAfter(retryAfterHeader);
        if (retryAfterMs != null) details.retryAfterMs = retryAfterMs;
      } else if (response.status >= 500) {
        errorCode = 'SERVER_ERROR';
        retryable = true;
      } else if (response.status === 408) {
        errorCode = 'TIMEOUT';
        retryable = true;
      } else if (response.status === 401 || response.status === 403) {
        errorCode = 'AUTH_ERROR';
        retryable = false;
      } else if (response.status === 404) {
        errorCode = 'NOT_FOUND';
        retryable = false;
      }

      return {
        success: false,
        status: response.status,
        data: null,
        error: {
          code: errorCode,
          message: `请求失败：HTTP ${response.status}`,
          retryable,
          details,
        },
        duration,
        retries: 0,
      };
    } catch (error: unknown) {
      const duration = Date.now() - start;
      let code = 'NETWORK_ERROR';
      let message = '网络请求异常';
      let retryable = true;

      if (error instanceof Error && error.name === 'AbortError') {
        code = 'TIMEOUT';
        message = `请求超时（>${this.timeout}ms）`;
      } else if (error instanceof Error) {
        message = error.message;
      }

      return {
        success: false,
        status: 0,
        data: null,
        error: { code, message, retryable },
        duration,
        retries: 0,
      };
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
