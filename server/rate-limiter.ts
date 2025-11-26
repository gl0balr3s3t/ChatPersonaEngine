import { EventEmitter } from "events";

interface RateBucket {
  tokens: number;
  lastRefill: number;
  maxTokens: number;
  refillRate: number;
  refillInterval: number;
}

interface RateLimiterConfig {
  twitchMessagesPerMinute: number;
  twitchMessagesPerSecond: number;
  openaiRequestsPerMinute: number;
  openaiTokensPerMinute: number;
  globalBurstLimit: number;
}

const DEFAULT_CONFIG: RateLimiterConfig = {
  twitchMessagesPerMinute: 20,
  twitchMessagesPerSecond: 1,
  openaiRequestsPerMinute: 60,
  openaiTokensPerMinute: 90000,
  globalBurstLimit: 10,
};

export class RateLimiter extends EventEmitter {
  private config: RateLimiterConfig;
  private twitchBuckets: Map<string, RateBucket> = new Map();
  private openaiRequestBucket: RateBucket;
  private openaiTokenBucket: RateBucket;
  private globalBucket: RateBucket;
  private backoffTimers: Map<string, number> = new Map();

  private stats = {
    twitchAllowed: 0,
    twitchBlocked: 0,
    openaiAllowed: 0,
    openaiBlocked: 0,
    tokensUsed: 0,
    backoffEvents: 0,
  };

  constructor(config: Partial<RateLimiterConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.openaiRequestBucket = this.createBucket(
      this.config.openaiRequestsPerMinute,
      this.config.openaiRequestsPerMinute,
      60000
    );

    this.openaiTokenBucket = this.createBucket(
      this.config.openaiTokensPerMinute,
      this.config.openaiTokensPerMinute,
      60000
    );

    this.globalBucket = this.createBucket(
      this.config.globalBurstLimit,
      this.config.globalBurstLimit,
      1000
    );
  }

  private createBucket(maxTokens: number, refillRate: number, refillInterval: number): RateBucket {
    return {
      tokens: maxTokens,
      lastRefill: Date.now(),
      maxTokens,
      refillRate,
      refillInterval,
    };
  }

  private refillBucket(bucket: RateBucket): void {
    const now = Date.now();
    const elapsed = now - bucket.lastRefill;
    const tokensToAdd = Math.floor((elapsed / bucket.refillInterval) * bucket.refillRate);
    
    if (tokensToAdd > 0) {
      bucket.tokens = Math.min(bucket.maxTokens, bucket.tokens + tokensToAdd);
      bucket.lastRefill = now;
    }
  }

  private consumeToken(bucket: RateBucket, count: number = 1): boolean {
    this.refillBucket(bucket);
    
    if (bucket.tokens >= count) {
      bucket.tokens -= count;
      return true;
    }
    return false;
  }

  private getTwitchBucket(botId: string): RateBucket {
    if (!this.twitchBuckets.has(botId)) {
      this.twitchBuckets.set(botId, this.createBucket(
        this.config.twitchMessagesPerMinute,
        this.config.twitchMessagesPerMinute,
        60000
      ));
    }
    return this.twitchBuckets.get(botId)!;
  }

  checkTwitchLimit(botId: string): { allowed: boolean; retryAfter: number } {
    const backoffUntil = this.backoffTimers.get(`twitch:${botId}`) || 0;
    const now = Date.now();
    
    if (now < backoffUntil) {
      return { allowed: false, retryAfter: backoffUntil - now };
    }

    const bucket = this.getTwitchBucket(botId);
    this.refillBucket(bucket);

    if (bucket.tokens < 1) {
      this.stats.twitchBlocked++;
      const retryAfter = Math.ceil((bucket.refillInterval / bucket.refillRate) * (1 - bucket.tokens));
      return { allowed: false, retryAfter };
    }

    return { allowed: true, retryAfter: 0 };
  }

  consumeTwitchToken(botId: string): boolean {
    const { allowed } = this.checkTwitchLimit(botId);
    if (!allowed) return false;

    const bucket = this.getTwitchBucket(botId);
    const consumed = this.consumeToken(bucket);
    
    if (consumed) {
      this.stats.twitchAllowed++;
    } else {
      this.stats.twitchBlocked++;
    }
    
    return consumed;
  }

  checkOpenAILimit(estimatedTokens: number = 1000): { allowed: boolean; retryAfter: number } {
    const backoffUntil = this.backoffTimers.get("openai") || 0;
    const now = Date.now();
    
    if (now < backoffUntil) {
      return { allowed: false, retryAfter: backoffUntil - now };
    }

    this.refillBucket(this.openaiRequestBucket);
    this.refillBucket(this.openaiTokenBucket);

    if (this.openaiRequestBucket.tokens < 1) {
      const retryAfter = Math.ceil(this.openaiRequestBucket.refillInterval / this.openaiRequestBucket.refillRate);
      return { allowed: false, retryAfter };
    }

    if (this.openaiTokenBucket.tokens < estimatedTokens) {
      const retryAfter = Math.ceil(
        (estimatedTokens - this.openaiTokenBucket.tokens) * 
        (this.openaiTokenBucket.refillInterval / this.openaiTokenBucket.refillRate)
      );
      return { allowed: false, retryAfter };
    }

    return { allowed: true, retryAfter: 0 };
  }

  consumeOpenAITokens(requestTokens: number, completionTokens: number): boolean {
    const totalTokens = requestTokens + completionTokens;
    const { allowed } = this.checkOpenAILimit(totalTokens);
    
    if (!allowed) {
      this.stats.openaiBlocked++;
      return false;
    }

    this.consumeToken(this.openaiRequestBucket);
    this.consumeToken(this.openaiTokenBucket, totalTokens);
    
    this.stats.openaiAllowed++;
    this.stats.tokensUsed += totalTokens;
    
    return true;
  }

  checkGlobalLimit(): boolean {
    this.refillBucket(this.globalBucket);
    return this.globalBucket.tokens >= 1;
  }

  consumeGlobalToken(): boolean {
    return this.consumeToken(this.globalBucket);
  }

  setBackoff(key: string, durationMs: number): void {
    const until = Date.now() + durationMs;
    this.backoffTimers.set(key, until);
    this.stats.backoffEvents++;
    this.emit("backoff", { key, durationMs, until });
    console.log(`[RateLimiter] Backoff set for ${key}: ${durationMs}ms`);
  }

  setTwitchBackoff(botId: string, durationMs: number): void {
    this.setBackoff(`twitch:${botId}`, durationMs);
  }

  setOpenAIBackoff(durationMs: number): void {
    this.setBackoff("openai", durationMs);
  }

  clearBackoff(key: string): void {
    this.backoffTimers.delete(key);
  }

  getWaitTime(botId: string): number {
    const twitchCheck = this.checkTwitchLimit(botId);
    const openaiCheck = this.checkOpenAILimit();
    
    return Math.max(twitchCheck.retryAfter, openaiCheck.retryAfter);
  }

  getBucketStatus(botId: string): {
    twitch: { tokens: number; max: number };
    openaiRequests: { tokens: number; max: number };
    openaiTokens: { tokens: number; max: number };
    global: { tokens: number; max: number };
  } {
    const twitchBucket = this.getTwitchBucket(botId);
    this.refillBucket(twitchBucket);
    this.refillBucket(this.openaiRequestBucket);
    this.refillBucket(this.openaiTokenBucket);
    this.refillBucket(this.globalBucket);

    return {
      twitch: { tokens: Math.floor(twitchBucket.tokens), max: twitchBucket.maxTokens },
      openaiRequests: { tokens: Math.floor(this.openaiRequestBucket.tokens), max: this.openaiRequestBucket.maxTokens },
      openaiTokens: { tokens: Math.floor(this.openaiTokenBucket.tokens), max: this.openaiTokenBucket.maxTokens },
      global: { tokens: Math.floor(this.globalBucket.tokens), max: this.globalBucket.maxTokens },
    };
  }

  getStats(): typeof this.stats & { 
    efficiency: number;
    tokenEfficiency: number;
  } {
    const totalTwitch = this.stats.twitchAllowed + this.stats.twitchBlocked;
    const totalOpenai = this.stats.openaiAllowed + this.stats.openaiBlocked;
    
    return {
      ...this.stats,
      efficiency: totalTwitch > 0 ? this.stats.twitchAllowed / totalTwitch : 1,
      tokenEfficiency: totalOpenai > 0 ? this.stats.openaiAllowed / totalOpenai : 1,
    };
  }

  updateConfig(config: Partial<RateLimiterConfig>): void {
    this.config = { ...this.config, ...config };
    
    this.openaiRequestBucket.maxTokens = this.config.openaiRequestsPerMinute;
    this.openaiRequestBucket.refillRate = this.config.openaiRequestsPerMinute;
    
    this.openaiTokenBucket.maxTokens = this.config.openaiTokensPerMinute;
    this.openaiTokenBucket.refillRate = this.config.openaiTokensPerMinute;
    
    this.globalBucket.maxTokens = this.config.globalBurstLimit;
    
    console.log("[RateLimiter] Config updated:", this.config);
  }

  reset(): void {
    this.twitchBuckets.clear();
    this.backoffTimers.clear();
    
    this.openaiRequestBucket.tokens = this.openaiRequestBucket.maxTokens;
    this.openaiTokenBucket.tokens = this.openaiTokenBucket.maxTokens;
    this.globalBucket.tokens = this.globalBucket.maxTokens;
    
    this.stats = {
      twitchAllowed: 0,
      twitchBlocked: 0,
      openaiAllowed: 0,
      openaiBlocked: 0,
      tokensUsed: 0,
      backoffEvents: 0,
    };
  }
}

export const rateLimiter = new RateLimiter();
