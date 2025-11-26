import { EventEmitter } from "events";
import { pool } from "./db";
import { responseOrchestrator } from "./response-orchestrator";
import { twitchManager } from "./twitch-manager";
import { requestQueue } from "./request-queue";
import { cache } from "./cache";
import { messageTimingEngine } from "./message-timing";
import { memoryManager } from "./memory-manager";

type LifecycleState = "starting" | "running" | "draining" | "stopped";

interface ShutdownHook {
  name: string;
  priority: number;
  handler: () => Promise<void>;
}

class LifecycleManager extends EventEmitter {
  private state: LifecycleState = "stopped";
  private shutdownHooks: ShutdownHook[] = [];
  private shutdownTimeout = 30000;
  private isShuttingDown = false;
  private startTime: number = 0;

  private stats = {
    startedAt: 0,
    shutdownInitiatedAt: 0,
    shutdownCompletedAt: 0,
    gracefulShutdown: false,
  };

  getState(): LifecycleState {
    return this.state;
  }

  getUptime(): number {
    if (this.startTime === 0) return 0;
    return Date.now() - this.startTime;
  }

  isDraining(): boolean {
    return this.state === "draining";
  }

  registerShutdownHook(name: string, priority: number, handler: () => Promise<void>): void {
    this.shutdownHooks.push({ name, priority, handler });
    this.shutdownHooks.sort((a, b) => b.priority - a.priority);
    console.log(`[Lifecycle] Registered shutdown hook: ${name} (priority: ${priority})`);
  }

  async start(): Promise<void> {
    if (this.state !== "stopped") {
      console.log(`[Lifecycle] Cannot start, current state: ${this.state}`);
      return;
    }

    this.state = "starting";
    this.startTime = Date.now();
    this.stats.startedAt = this.startTime;

    console.log("[Lifecycle] Starting application services...");

    this.registerDefaultHooks();

    process.on("SIGTERM", () => this.initiateShutdown("SIGTERM"));
    process.on("SIGINT", () => this.initiateShutdown("SIGINT"));
    process.on("uncaughtException", (error) => {
      console.error("[Lifecycle] Uncaught exception:", error);
      this.initiateShutdown("uncaughtException");
    });
    process.on("unhandledRejection", (reason, promise) => {
      console.error("[Lifecycle] Unhandled rejection:", reason);
    });

    memoryManager.start();
    
    requestQueue.setBackpressureCheck(() => memoryManager.isBackpressure());
    memoryManager.on("backpressureEnabled", () => requestQueue.pause());
    memoryManager.on("backpressureDisabled", () => requestQueue.resume());
    
    requestQueue.start();

    this.state = "running";
    this.emit("started");
    console.log("[Lifecycle] Application started successfully");
  }

  private registerDefaultHooks(): void {
    this.registerShutdownHook("request-queue", 100, async () => {
      console.log("[Lifecycle] Stopping request queue...");
      requestQueue.stop();
    });

    this.registerShutdownHook("response-orchestrator", 90, async () => {
      console.log("[Lifecycle] Stopping response orchestrator...");
      await responseOrchestrator.stop();
    });

    this.registerShutdownHook("twitch-manager", 80, async () => {
      console.log("[Lifecycle] Disconnecting Twitch connections...");
      await twitchManager.disconnectAll();
    });

    this.registerShutdownHook("message-timing", 70, async () => {
      console.log("[Lifecycle] Cleaning up timing engine...");
      messageTimingEngine.destroy();
    });

    this.registerShutdownHook("cache", 60, async () => {
      console.log("[Lifecycle] Clearing cache...");
      cache.clearAll();
    });

    this.registerShutdownHook("memory-manager", 50, async () => {
      console.log("[Lifecycle] Stopping memory manager...");
      memoryManager.stop();
    });

    this.registerShutdownHook("database-pool", 10, async () => {
      console.log("[Lifecycle] Closing database connections...");
      await pool.end();
    });
  }

  private async initiateShutdown(signal: string): Promise<void> {
    if (this.isShuttingDown) {
      console.log(`[Lifecycle] Shutdown already in progress, ignoring ${signal}`);
      return;
    }

    this.isShuttingDown = true;
    this.state = "draining";
    this.stats.shutdownInitiatedAt = Date.now();

    console.log(`[Lifecycle] Received ${signal}, initiating graceful shutdown...`);
    this.emit("draining");

    const shutdownPromise = this.executeShutdownHooks();
    const timeoutPromise = new Promise<void>((_, reject) => {
      setTimeout(() => reject(new Error("Shutdown timeout")), this.shutdownTimeout);
    });

    try {
      await Promise.race([shutdownPromise, timeoutPromise]);
      this.stats.gracefulShutdown = true;
      console.log("[Lifecycle] Graceful shutdown completed");
    } catch (error) {
      console.error("[Lifecycle] Shutdown error or timeout:", error);
      this.stats.gracefulShutdown = false;
    }

    this.state = "stopped";
    this.stats.shutdownCompletedAt = Date.now();
    this.emit("stopped");

    process.exit(this.stats.gracefulShutdown ? 0 : 1);
  }

  private async executeShutdownHooks(): Promise<void> {
    for (const hook of this.shutdownHooks) {
      try {
        console.log(`[Lifecycle] Executing shutdown hook: ${hook.name}`);
        await hook.handler();
        console.log(`[Lifecycle] Completed shutdown hook: ${hook.name}`);
      } catch (error) {
        console.error(`[Lifecycle] Error in shutdown hook ${hook.name}:`, error);
      }
    }
  }

  getStats(): typeof this.stats & { uptime: number; state: LifecycleState } {
    return {
      ...this.stats,
      uptime: this.getUptime(),
      state: this.state,
    };
  }
}

export const lifecycle = new LifecycleManager();
