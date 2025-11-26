import { EventEmitter } from "events";

interface QueuedRequest<T> {
  id: string;
  botId: string;
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
  createdAt: number;
  priority: number;
}

interface CircuitBreakerState {
  failures: number;
  lastFailure: number;
  state: "closed" | "open" | "half-open";
  successCount: number;
}

interface RequestQueueConfig {
  maxConcurrentPerBot: number;
  requestTimeout: number;
  circuitBreakerThreshold: number;
  circuitBreakerResetTime: number;
  maxQueueSize: number;
  deduplicationWindow: number;
}

const DEFAULT_CONFIG: RequestQueueConfig = {
  maxConcurrentPerBot: 2,
  requestTimeout: 30000,
  circuitBreakerThreshold: 5,
  circuitBreakerResetTime: 60000,
  maxQueueSize: 100,
  deduplicationWindow: 5000,
};

type BackpressureCheck = () => boolean;

export class RequestQueueManager extends EventEmitter {
  private queues: Map<string, QueuedRequest<any>[]> = new Map();
  private activeRequests: Map<string, number> = new Map();
  private circuitBreakers: Map<string, CircuitBreakerState> = new Map();
  private recentRequests: Map<string, { result: any; timestamp: number }> = new Map();
  private config: RequestQueueConfig;
  private processingInterval: NodeJS.Timeout | null = null;
  private cleanupInterval: NodeJS.Timeout | null = null;
  private backpressureCheck: BackpressureCheck | null = null;
  private isPaused = false;

  private stats = {
    totalQueued: 0,
    totalProcessed: 0,
    totalTimeouts: 0,
    totalCircuitBreaks: 0,
    totalDeduplicated: 0,
    totalBackpressureRejected: 0,
    avgProcessingTime: 0,
    processingTimes: [] as number[],
  };

  constructor(config: Partial<RequestQueueConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  setBackpressureCheck(check: BackpressureCheck): void {
    this.backpressureCheck = check;
  }

  pause(): void {
    this.isPaused = true;
    this.emit("paused");
  }

  resume(): void {
    this.isPaused = false;
    this.emit("resumed");
  }

  start(): void {
    if (this.processingInterval) return;
    
    this.processingInterval = setInterval(() => this.processQueues(), 100);
    this.cleanupInterval = setInterval(() => this.cleanup(), 30000);
    
    console.log("[RequestQueue] Started with config:", this.config);
  }

  stop(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = null;
    }
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }

    Array.from(this.queues.values()).forEach(queue => {
      for (const request of queue) {
        clearTimeout(request.timeout);
        request.reject(new Error("Queue shutdown"));
      }
    });
    this.queues.clear();
    this.activeRequests.clear();
    
    console.log("[RequestQueue] Stopped");
  }

  async enqueue<T>(
    botId: string,
    requestId: string,
    execute: () => Promise<T>,
    options: { priority?: number; deduplicationKey?: string } = {}
  ): Promise<T> {
    const { priority = 0, deduplicationKey } = options;

    if (this.isPaused) {
      this.stats.totalBackpressureRejected++;
      throw new Error(`Request queue paused (backpressure)`);
    }

    if (this.backpressureCheck && this.backpressureCheck()) {
      this.stats.totalBackpressureRejected++;
      throw new Error(`Request rejected due to memory backpressure`);
    }

    if (deduplicationKey) {
      const cached = this.recentRequests.get(deduplicationKey);
      if (cached && Date.now() - cached.timestamp < this.config.deduplicationWindow) {
        this.stats.totalDeduplicated++;
        return cached.result as T;
      }
    }

    const circuitState = this.getCircuitBreakerState(botId);
    if (circuitState.state === "open") {
      if (Date.now() - circuitState.lastFailure > this.config.circuitBreakerResetTime) {
        circuitState.state = "half-open";
        circuitState.successCount = 0;
      } else {
        this.stats.totalCircuitBreaks++;
        throw new Error(`Circuit breaker open for bot ${botId}`);
      }
    }

    const queue = this.getQueue(botId);
    if (queue.length >= this.config.maxQueueSize) {
      throw new Error(`Queue full for bot ${botId}`);
    }

    return new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        const idx = queue.findIndex(r => r.id === requestId);
        if (idx !== -1) {
          queue.splice(idx, 1);
          this.stats.totalTimeouts++;
          reject(new Error(`Request timeout for bot ${botId}`));
        }
      }, this.config.requestTimeout);

      const request: QueuedRequest<T> = {
        id: requestId,
        botId,
        execute,
        resolve: (value: T) => {
          if (deduplicationKey) {
            this.recentRequests.set(deduplicationKey, {
              result: value,
              timestamp: Date.now(),
            });
          }
          resolve(value);
        },
        reject,
        timeout,
        createdAt: Date.now(),
        priority,
      };

      queue.push(request);
      queue.sort((a, b) => b.priority - a.priority);
      
      this.stats.totalQueued++;
      this.emit("queued", { botId, requestId, queueLength: queue.length });
    });
  }

  private getQueue(botId: string): QueuedRequest<any>[] {
    if (!this.queues.has(botId)) {
      this.queues.set(botId, []);
    }
    return this.queues.get(botId)!;
  }

  private getCircuitBreakerState(botId: string): CircuitBreakerState {
    if (!this.circuitBreakers.has(botId)) {
      this.circuitBreakers.set(botId, {
        failures: 0,
        lastFailure: 0,
        state: "closed",
        successCount: 0,
      });
    }
    return this.circuitBreakers.get(botId)!;
  }

  private getActiveCount(botId: string): number {
    return this.activeRequests.get(botId) || 0;
  }

  private setActiveCount(botId: string, count: number): void {
    this.activeRequests.set(botId, count);
  }

  private async processQueues(): Promise<void> {
    const entries = Array.from(this.queues.entries());
    for (const [botId, queue] of entries) {
      const activeCount = this.getActiveCount(botId);
      const available = this.config.maxConcurrentPerBot - activeCount;
      
      if (available <= 0 || queue.length === 0) continue;

      const toProcess = queue.splice(0, available);
      this.setActiveCount(botId, activeCount + toProcess.length);

      for (const request of toProcess) {
        this.processRequest(request);
      }
    }
  }

  private async processRequest<T>(request: QueuedRequest<T>): Promise<void> {
    const startTime = Date.now();
    const circuitState = this.getCircuitBreakerState(request.botId);

    try {
      const result = await request.execute();
      
      clearTimeout(request.timeout);
      
      const processingTime = Date.now() - startTime;
      this.recordProcessingTime(processingTime);
      
      if (circuitState.state === "half-open") {
        circuitState.successCount++;
        if (circuitState.successCount >= 3) {
          circuitState.state = "closed";
          circuitState.failures = 0;
          this.emit("circuitClosed", { botId: request.botId });
        }
      }
      
      this.stats.totalProcessed++;
      request.resolve(result);
      
      this.emit("processed", {
        botId: request.botId,
        requestId: request.id,
        processingTime,
      });
    } catch (error) {
      clearTimeout(request.timeout);
      
      circuitState.failures++;
      circuitState.lastFailure = Date.now();
      
      if (circuitState.failures >= this.config.circuitBreakerThreshold) {
        circuitState.state = "open";
        this.emit("circuitOpen", { botId: request.botId, failures: circuitState.failures });
      }
      
      request.reject(error as Error);
      
      this.emit("error", {
        botId: request.botId,
        requestId: request.id,
        error: (error as Error).message,
      });
    } finally {
      const activeCount = this.getActiveCount(request.botId);
      this.setActiveCount(request.botId, Math.max(0, activeCount - 1));
    }
  }

  private recordProcessingTime(time: number): void {
    this.stats.processingTimes.push(time);
    if (this.stats.processingTimes.length > 100) {
      this.stats.processingTimes.shift();
    }
    this.stats.avgProcessingTime = 
      this.stats.processingTimes.reduce((a, b) => a + b, 0) / this.stats.processingTimes.length;
  }

  private cleanup(): void {
    const now = Date.now();
    
    const recentEntries = Array.from(this.recentRequests.entries());
    for (const [key, cached] of recentEntries) {
      if (now - cached.timestamp > this.config.deduplicationWindow * 2) {
        this.recentRequests.delete(key);
      }
    }

    const circuitEntries = Array.from(this.circuitBreakers.entries());
    for (const [, state] of circuitEntries) {
      if (state.state === "open" && now - state.lastFailure > this.config.circuitBreakerResetTime * 2) {
        state.state = "closed";
        state.failures = 0;
        state.successCount = 0;
      }
    }
  }

  isPausedState(): boolean {
    return this.isPaused;
  }

  getStats(): typeof this.stats & { 
    queueSizes: Record<string, number>;
    circuitBreakers: Record<string, CircuitBreakerState>;
    paused: boolean;
  } {
    const queueSizes: Record<string, number> = {};
    const queueEntries = Array.from(this.queues.entries());
    for (const [botId, queue] of queueEntries) {
      queueSizes[botId] = queue.length;
    }

    const circuitBreakerStates: Record<string, CircuitBreakerState> = {};
    const cbEntries = Array.from(this.circuitBreakers.entries());
    for (const [botId, state] of cbEntries) {
      circuitBreakerStates[botId] = { ...state };
    }

    return {
      ...this.stats,
      queueSizes,
      circuitBreakers: circuitBreakerStates,
      paused: this.isPaused,
    };
  }

  getCircuitBreakerStatus(botId: string): CircuitBreakerState {
    return this.getCircuitBreakerState(botId);
  }

  resetCircuitBreaker(botId: string): void {
    const state = this.circuitBreakers.get(botId);
    if (state) {
      state.state = "closed";
      state.failures = 0;
      state.successCount = 0;
      state.lastFailure = 0;
      this.emit("circuitReset", { botId });
    }
  }

  getQueueLength(botId: string): number {
    return this.getQueue(botId).length;
  }

  clearQueue(botId: string): void {
    const queue = this.queues.get(botId);
    if (queue) {
      for (const request of queue) {
        clearTimeout(request.timeout);
        request.reject(new Error("Queue cleared"));
      }
      queue.length = 0;
    }
  }
}

export const requestQueue = new RequestQueueManager({
  maxConcurrentPerBot: 2,
  requestTimeout: 30000,
  circuitBreakerThreshold: 5,
  circuitBreakerResetTime: 60000,
  maxQueueSize: 50,
  deduplicationWindow: 3000,
});
