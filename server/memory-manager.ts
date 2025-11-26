import { EventEmitter } from "events";
import { storage } from "./storage";
import { cache } from "./cache";
import { db } from "./db";
import { memories, chatMessages, embeddings, webSearchCache, toolExecutions } from "@shared/schema";
import { lt, sql, and } from "drizzle-orm";

interface MemoryConfig {
  heapWarningThreshold: number;
  heapCriticalThreshold: number;
  checkInterval: number;
  cleanupInterval: number;
  maxChatHistoryDays: number;
  maxEmbeddingsAge: number;
  maxToolExecutionAge: number;
  maxWebCacheAge: number;
}

const DEFAULT_CONFIG: MemoryConfig = {
  heapWarningThreshold: 0.7,
  heapCriticalThreshold: 0.85,
  checkInterval: 30000,
  cleanupInterval: 300000,
  maxChatHistoryDays: 7,
  maxEmbeddingsAge: 604800000,
  maxToolExecutionAge: 86400000,
  maxWebCacheAge: 3600000,
};

interface MemoryStats {
  heapUsed: number;
  heapTotal: number;
  heapUsedMB: number;
  heapTotalMB: number;
  heapUsagePercent: number;
  rss: number;
  rssMB: number;
  external: number;
  externalMB: number;
  gcRuns: number;
  lastCleanup: number;
  itemsCleaned: {
    memories: number;
    messages: number;
    embeddings: number;
    toolExecutions: number;
    webCache: number;
    cacheEntries: number;
  };
}

export class MemoryManager extends EventEmitter {
  private config: MemoryConfig;
  private checkTimer: NodeJS.Timeout | null = null;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private gcRuns = 0;
  private lastCleanup = 0;
  private itemsCleaned = {
    memories: 0,
    messages: 0,
    embeddings: 0,
    toolExecutions: 0,
    webCache: 0,
    cacheEntries: 0,
  };
  private isBackpressureActive = false;

  constructor(config: Partial<MemoryConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  start(): void {
    if (this.checkTimer) return;

    this.checkTimer = setInterval(() => this.checkMemory(), this.config.checkInterval);
    this.cleanupTimer = setInterval(() => this.runCleanup(), this.config.cleanupInterval);

    console.log("[MemoryManager] Started with config:", {
      heapWarning: `${this.config.heapWarningThreshold * 100}%`,
      heapCritical: `${this.config.heapCriticalThreshold * 100}%`,
      checkInterval: `${this.config.checkInterval / 1000}s`,
      cleanupInterval: `${this.config.cleanupInterval / 1000}s`,
    });

    this.checkMemory();
  }

  stop(): void {
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    console.log("[MemoryManager] Stopped");
  }

  private checkMemory(): void {
    const stats = this.getStats();
    
    if (stats.heapUsagePercent >= this.config.heapCriticalThreshold) {
      console.warn(`[MemoryManager] CRITICAL: Heap usage at ${(stats.heapUsagePercent * 100).toFixed(1)}%`);
      this.enableBackpressure();
      this.emergencyCleanup();
      this.emit("critical", stats);
    } else if (stats.heapUsagePercent >= this.config.heapWarningThreshold) {
      console.warn(`[MemoryManager] WARNING: Heap usage at ${(stats.heapUsagePercent * 100).toFixed(1)}%`);
      this.runCleanup();
      this.emit("warning", stats);
    } else if (this.isBackpressureActive && stats.heapUsagePercent < this.config.heapWarningThreshold * 0.8) {
      this.disableBackpressure();
    }
  }

  private enableBackpressure(): void {
    if (!this.isBackpressureActive) {
      this.isBackpressureActive = true;
      console.log("[MemoryManager] Backpressure ENABLED - limiting new work");
      this.emit("backpressureEnabled");
    }
  }

  private disableBackpressure(): void {
    if (this.isBackpressureActive) {
      this.isBackpressureActive = false;
      console.log("[MemoryManager] Backpressure DISABLED - resuming normal operations");
      this.emit("backpressureDisabled");
    }
  }

  isBackpressure(): boolean {
    return this.isBackpressureActive;
  }

  private async emergencyCleanup(): Promise<void> {
    console.log("[MemoryManager] Running emergency cleanup...");
    
    cache.clearAll();
    this.itemsCleaned.cacheEntries += 1;

    try {
      if (global.gc) {
        global.gc();
        this.gcRuns++;
        console.log("[MemoryManager] Forced garbage collection");
      }
    } catch (e) {
    }

    await this.cleanExpiredMemories();
    await this.cleanOldChatHistory(1);
    await this.cleanOldEmbeddings();
  }

  async runCleanup(): Promise<void> {
    this.lastCleanup = Date.now();
    console.log("[MemoryManager] Running scheduled cleanup...");

    const prunedCache = cache.prune();
    this.itemsCleaned.cacheEntries += prunedCache;

    await Promise.all([
      this.cleanExpiredMemories(),
      this.cleanOldChatHistory(this.config.maxChatHistoryDays),
      this.cleanOldEmbeddings(),
      this.cleanOldToolExecutions(),
      this.cleanExpiredWebCache(),
    ]);

    console.log("[MemoryManager] Cleanup complete:", this.itemsCleaned);
    this.emit("cleanup", this.itemsCleaned);
  }

  private async cleanExpiredMemories(): Promise<number> {
    try {
      const result = await db.delete(memories)
        .where(
          and(
            sql`${memories.expiresAt} IS NOT NULL`,
            lt(memories.expiresAt, new Date())
          )
        )
        .returning({ id: memories.id });

      this.itemsCleaned.memories += result.length;
      if (result.length > 0) {
        console.log(`[MemoryManager] Cleaned ${result.length} expired memories`);
      }
      return result.length;
    } catch (error) {
      console.error("[MemoryManager] Error cleaning memories:", error);
      return 0;
    }
  }

  private async cleanOldChatHistory(days: number): Promise<number> {
    try {
      const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      
      const result = await db.delete(chatMessages)
        .where(lt(chatMessages.timestamp, cutoffDate))
        .returning({ id: chatMessages.id });

      this.itemsCleaned.messages += result.length;
      if (result.length > 0) {
        console.log(`[MemoryManager] Cleaned ${result.length} old chat messages`);
      }
      return result.length;
    } catch (error) {
      console.error("[MemoryManager] Error cleaning chat history:", error);
      return 0;
    }
  }

  private async cleanOldEmbeddings(): Promise<number> {
    try {
      const cutoffDate = new Date(Date.now() - this.config.maxEmbeddingsAge);
      
      const result = await db.delete(embeddings)
        .where(lt(embeddings.createdAt, cutoffDate))
        .returning({ id: embeddings.id });

      this.itemsCleaned.embeddings += result.length;
      if (result.length > 0) {
        console.log(`[MemoryManager] Cleaned ${result.length} old embeddings`);
      }
      return result.length;
    } catch (error) {
      console.error("[MemoryManager] Error cleaning embeddings:", error);
      return 0;
    }
  }

  private async cleanOldToolExecutions(): Promise<number> {
    try {
      const cutoffDate = new Date(Date.now() - this.config.maxToolExecutionAge);
      
      const result = await db.delete(toolExecutions)
        .where(lt(toolExecutions.startedAt, cutoffDate))
        .returning({ id: toolExecutions.id });

      this.itemsCleaned.toolExecutions += result.length;
      if (result.length > 0) {
        console.log(`[MemoryManager] Cleaned ${result.length} old tool executions`);
      }
      return result.length;
    } catch (error) {
      console.error("[MemoryManager] Error cleaning tool executions:", error);
      return 0;
    }
  }

  private async cleanExpiredWebCache(): Promise<number> {
    try {
      const result = await db.delete(webSearchCache)
        .where(lt(webSearchCache.expiresAt, new Date()))
        .returning({ id: webSearchCache.id });

      this.itemsCleaned.webCache += result.length;
      if (result.length > 0) {
        console.log(`[MemoryManager] Cleaned ${result.length} expired web cache entries`);
      }
      return result.length;
    } catch (error) {
      console.error("[MemoryManager] Error cleaning web cache:", error);
      return 0;
    }
  }

  getStats(): MemoryStats {
    const memUsage = process.memoryUsage();
    
    return {
      heapUsed: memUsage.heapUsed,
      heapTotal: memUsage.heapTotal,
      heapUsedMB: Math.round(memUsage.heapUsed / 1024 / 1024),
      heapTotalMB: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsagePercent: memUsage.heapUsed / memUsage.heapTotal,
      rss: memUsage.rss,
      rssMB: Math.round(memUsage.rss / 1024 / 1024),
      external: memUsage.external,
      externalMB: Math.round(memUsage.external / 1024 / 1024),
      gcRuns: this.gcRuns,
      lastCleanup: this.lastCleanup,
      itemsCleaned: { ...this.itemsCleaned },
    };
  }

  updateConfig(config: Partial<MemoryConfig>): void {
    this.config = { ...this.config, ...config };
    console.log("[MemoryManager] Config updated");
  }

  resetStats(): void {
    this.gcRuns = 0;
    this.itemsCleaned = {
      memories: 0,
      messages: 0,
      embeddings: 0,
      toolExecutions: 0,
      webCache: 0,
      cacheEntries: 0,
    };
  }
}

export const memoryManager = new MemoryManager();
