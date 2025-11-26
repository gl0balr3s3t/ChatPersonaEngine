import { db } from "./db";
import { messageQueue } from "@shared/schema";
import { eq, lte, and, sql } from "drizzle-orm";
import { EventEmitter } from "events";
import { cache } from "./cache";

interface QueuedItem {
  id: string;
  botId: string;
  message: string;
  scheduledFor: Date;
  triggerMessageId: string | null;
  responseType: string;
  priority: number;
  attempts: number;
  maxAttempts: number;
}

interface PersistentQueueConfig {
  pollInterval: number;
  maxBatchSize: number;
  retryDelay: number;
  cleanupInterval: number;
  maxAge: number;
}

const DEFAULT_CONFIG: PersistentQueueConfig = {
  pollInterval: 1000,
  maxBatchSize: 10,
  retryDelay: 5000,
  cleanupInterval: 300000,
  maxAge: 3600000,
};

export class PersistentQueueManager extends EventEmitter {
  private config: PersistentQueueConfig;
  private pollTimer: NodeJS.Timeout | null = null;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private isProcessing = false;
  private isStarted = false;
  private processCallback: ((item: QueuedItem) => Promise<boolean>) | null = null;

  private stats = {
    enqueued: 0,
    processed: 0,
    failed: 0,
    retried: 0,
    expired: 0,
    recovered: 0,
  };

  constructor(config: Partial<PersistentQueueConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  setProcessCallback(callback: (item: QueuedItem) => Promise<boolean>): void {
    this.processCallback = callback;
  }

  async start(): Promise<void> {
    if (this.isStarted) return;
    this.isStarted = true;

    await this.recoverPendingItems();

    this.pollTimer = setInterval(() => this.poll(), this.config.pollInterval);
    this.cleanupTimer = setInterval(() => this.cleanup(), this.config.cleanupInterval);

    console.log("[PersistentQueue] Started with config:", this.config);
  }

  stop(): void {
    this.isStarted = false;
    
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }

    console.log("[PersistentQueue] Stopped");
  }

  async enqueue(
    botId: string,
    message: string,
    scheduledFor: Date,
    options: {
      triggerMessageId?: string;
      responseType?: string;
      priority?: number;
      maxAttempts?: number;
      metadata?: Record<string, any>;
    } = {}
  ): Promise<string> {
    const {
      triggerMessageId = null,
      responseType = "auto",
      priority = 0,
      maxAttempts = 3,
      metadata = {},
    } = options;

    const [result] = await db.insert(messageQueue).values({
      botId,
      message,
      scheduledFor,
      triggerMessageId,
      responseType,
      priority,
      maxAttempts,
      metadata,
      status: "pending",
      attempts: 0,
    }).returning();

    this.stats.enqueued++;
    this.emit("enqueued", { id: result.id, botId, message });

    return result.id;
  }

  private async recoverPendingItems(): Promise<void> {
    try {
      const pendingItems = await db.select()
        .from(messageQueue)
        .where(
          and(
            eq(messageQueue.status, "pending"),
            lte(messageQueue.scheduledFor, new Date())
          )
        )
        .orderBy(messageQueue.priority, messageQueue.scheduledFor)
        .limit(100);

      if (pendingItems.length > 0) {
        console.log(`[PersistentQueue] Recovering ${pendingItems.length} pending items from previous session`);
        this.stats.recovered = pendingItems.length;
        this.emit("recovered", { count: pendingItems.length });
      }
    } catch (error) {
      console.error("[PersistentQueue] Error recovering pending items:", error);
    }
  }

  private async poll(): Promise<void> {
    if (this.isProcessing || !this.processCallback) return;
    this.isProcessing = true;

    try {
      const readyItems = await db.select()
        .from(messageQueue)
        .where(
          and(
            eq(messageQueue.status, "pending"),
            lte(messageQueue.scheduledFor, new Date())
          )
        )
        .orderBy(messageQueue.priority, messageQueue.scheduledFor)
        .limit(this.config.maxBatchSize);

      for (const item of readyItems) {
        await this.processItem(item as unknown as QueuedItem & { id: string });
      }
    } catch (error) {
      console.error("[PersistentQueue] Poll error:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  private async processItem(item: QueuedItem): Promise<void> {
    if (!this.processCallback) return;

    try {
      await db.update(messageQueue)
        .set({ 
          status: "processing",
          attempts: sql`${messageQueue.attempts} + 1`,
        })
        .where(eq(messageQueue.id, item.id));

      const success = await this.processCallback(item);

      if (success) {
        await db.update(messageQueue)
          .set({ 
            status: "completed",
            processedAt: new Date(),
          })
          .where(eq(messageQueue.id, item.id));
        
        this.stats.processed++;
        this.emit("processed", { id: item.id, botId: item.botId });
      } else {
        await this.handleFailure(item, "Process returned false");
      }
    } catch (error) {
      await this.handleFailure(item, (error as Error).message);
    }
  }

  private async handleFailure(item: QueuedItem, errorMessage: string): Promise<void> {
    const newAttempts = item.attempts + 1;

    if (newAttempts >= item.maxAttempts) {
      await db.update(messageQueue)
        .set({ 
          status: "failed",
          lastError: errorMessage,
          processedAt: new Date(),
        })
        .where(eq(messageQueue.id, item.id));

      this.stats.failed++;
      this.emit("failed", { id: item.id, botId: item.botId, error: errorMessage });
    } else {
      const retryAt = new Date(Date.now() + this.config.retryDelay * Math.pow(2, newAttempts));
      
      await db.update(messageQueue)
        .set({ 
          status: "pending",
          scheduledFor: retryAt,
          lastError: errorMessage,
        })
        .where(eq(messageQueue.id, item.id));

      this.stats.retried++;
      this.emit("retrying", { id: item.id, botId: item.botId, attempts: newAttempts, retryAt });
    }
  }

  private async cleanup(): Promise<void> {
    try {
      const expireTime = new Date(Date.now() - this.config.maxAge);
      
      const result = await db.delete(messageQueue)
        .where(
          and(
            sql`${messageQueue.status} IN ('completed', 'failed')`,
            lte(messageQueue.createdAt, expireTime)
          )
        )
        .returning({ id: messageQueue.id });

      if (result.length > 0) {
        this.stats.expired += result.length;
        console.log(`[PersistentQueue] Cleaned up ${result.length} old items`);
      }
    } catch (error) {
      console.error("[PersistentQueue] Cleanup error:", error);
    }
  }

  async cancelItem(id: string): Promise<boolean> {
    try {
      await db.update(messageQueue)
        .set({ status: "cancelled" })
        .where(
          and(
            eq(messageQueue.id, id),
            eq(messageQueue.status, "pending")
          )
        );
      return true;
    } catch (error) {
      console.error("[PersistentQueue] Cancel error:", error);
      return false;
    }
  }

  async cancelBotItems(botId: string): Promise<number> {
    try {
      const result = await db.update(messageQueue)
        .set({ status: "cancelled" })
        .where(
          and(
            eq(messageQueue.botId, botId),
            eq(messageQueue.status, "pending")
          )
        )
        .returning({ id: messageQueue.id });
      return result.length;
    } catch (error) {
      console.error("[PersistentQueue] Cancel bot items error:", error);
      return 0;
    }
  }

  async getPendingCount(botId?: string): Promise<number> {
    try {
      const conditions = [eq(messageQueue.status, "pending")];
      if (botId) {
        conditions.push(eq(messageQueue.botId, botId));
      }

      const result = await db.select({ count: sql<number>`count(*)` })
        .from(messageQueue)
        .where(and(...conditions));

      return Number(result[0]?.count || 0);
    } catch (error) {
      return 0;
    }
  }

  getStats(): typeof this.stats {
    return { ...this.stats };
  }
}

export const persistentQueue = new PersistentQueueManager();
