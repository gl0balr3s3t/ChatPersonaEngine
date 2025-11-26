import { twitchManager } from "./twitch-manager";
import { aiEngine } from "./ai-engine";
import { messageTimingEngine } from "./message-timing";
import { messageValidator } from "./message-validator";
import { storage } from "./storage";
import { cachedStorage } from "./cached-storage";
import { cache } from "./cache";
import { requestQueue } from "./request-queue";
import { rateLimiter } from "./rate-limiter";
import { persistentQueue } from "./persistent-queue";
import { memoryManager } from "./memory-manager";
import { ChatMessage, Bot, Settings } from "@shared/schema";
import { EventEmitter } from "events";

interface PendingResponse {
  botId: string;
  message: string;
  scheduledTime: number;
  triggerMessageId: string;
}

export class ResponseOrchestrator extends EventEmitter {
  private pendingResponses: Map<string, PendingResponse> = new Map();
  private processingQueue: boolean = false;
  private queueInterval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  async start(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;
    
    persistentQueue.setProcessCallback(async (item) => {
      return await twitchManager.sendMessage(item.botId, item.message);
    });
    await persistentQueue.start();

    await twitchManager.initialize();

    twitchManager.on("message", async (message: ChatMessage) => {
      if (memoryManager.isBackpressure()) {
        console.log("[ResponseOrchestrator] Skipping message processing due to backpressure");
        return;
      }
      await this.handleIncomingMessage(message);
    });

    this.queueInterval = setInterval(() => this.processQueue(), 1000);
    
    console.log("[ResponseOrchestrator] Started with all optimization layers");
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    
    if (this.queueInterval) {
      clearInterval(this.queueInterval);
      this.queueInterval = null;
    }

    persistentQueue.stop();

    await twitchManager.disconnectAll();
    console.log("[ResponseOrchestrator] Stopped");
  }

  private async handleIncomingMessage(message: ChatMessage): Promise<void> {
    const settings = await cachedStorage.getSettings();
    
    if (!settings.autoRespond) return;

    messageTimingEngine.recordActivity();
    
    cache.invalidateRecentMessages(message.channel);

    const bots = await cachedStorage.getAllBots();
    const enabledBots = bots.filter(b => b.isEnabled && b.status === "online");

    if (enabledBots.length === 0) return;

    const recentMessages = await cachedStorage.getRecentMessages(message.channel, settings.shortTermMinutes);

    for (const bot of enabledBots) {
      const twitchCheck = rateLimiter.checkTwitchLimit(bot.id);
      if (!twitchCheck.allowed || messageTimingEngine.isRateLimited(bot.id, settings)) {
        continue;
      }

      const shouldRespond = await aiEngine.shouldBotRespond(bot, message, recentMessages, settings);

      if (shouldRespond.respond) {
        await this.queueBotResponse(bot, message, recentMessages, shouldRespond.type, settings);
      }
    }

    if (!message.isBot) {
      for (const bot of enabledBots) {
        await aiEngine.extractMemories(message, bot.id);
      }
    }
  }

  private async queueBotResponse(
    bot: Bot,
    triggerMessage: ChatMessage,
    recentMessages: ChatMessage[],
    responseType: string,
    settings: Settings
  ): Promise<void> {
    const MAX_REGENERATION_ATTEMPTS = 3;
    const requestId = `${bot.id}-${triggerMessage.id}-${Date.now()}`;
    const dedupeKey = `response:${bot.id}:${triggerMessage.id}`;
    
    try {
      const openaiCheck = rateLimiter.checkOpenAILimit(2000);
      if (!openaiCheck.allowed) {
        console.log(`[ResponseOrchestrator] OpenAI rate limited for ${bot.name}, retry after ${openaiCheck.retryAfter}ms`);
        return;
      }

      const validatedMessage = await requestQueue.enqueue(
        bot.id,
        requestId,
        async () => {
          const personality = await cachedStorage.getPersonality(bot.id);
          const memories = await storage.getRelevantMemories(bot.id, 15);
          
          const mentionedUsernames = recentMessages
            .filter(m => !m.isBot)
            .map(m => m.username);
          const uniqueUsernames = Array.from(new Set(mentionedUsernames)).slice(0, 5);
          const chatters = await Promise.all(
            uniqueUsernames.map(u => cachedStorage.getChatter(u))
          );
          const relevantChatters = chatters.filter(c => c !== undefined) as NonNullable<typeof chatters[0]>[];

          const streamContext = await cachedStorage.getStreamContext(triggerMessage.channel);

          let validated: string | null = null;
          let attempts = 0;

          while (!validated && attempts < MAX_REGENERATION_ATTEMPTS) {
            attempts++;
            
            const response = await aiEngine.generateResponse({
              bot,
              personality: personality || null,
              recentMessages,
              memories,
              relevantChatters,
              streamContext: streamContext || null,
              settings,
              triggerMessage,
              conversationType: responseType as any,
            });

            rateLimiter.consumeOpenAITokens(1500, 500);

            if (!response.shouldRespond || !response.message) {
              return null;
            }

            let messageToCheck = messageValidator.cleanMessage(response.message);
            const validation = messageValidator.validate(messageToCheck, bot.name);

            if (validation.isValid) {
              validated = messageToCheck;
              if (validation.severity === "warning") {
                console.log(`[ResponseOrchestrator] Message passed with warning (${bot.name}): ${validation.reason}`);
              }
            } else {
              console.log(`[ResponseOrchestrator] Message rejected (${bot.name}, attempt ${attempts}/${MAX_REGENERATION_ATTEMPTS}): ${validation.reason}`);
              
              if (validation.suggestedAction === "discard") {
                return null;
              }
            }
          }

          return validated;
        },
        { priority: responseType === "mention" ? 10 : 0, deduplicationKey: dedupeKey }
      );

      if (!validatedMessage) {
        return;
      }

      const delay = await messageTimingEngine.calculateDelay(
        bot.id,
        validatedMessage.length,
        responseType,
        settings
      );

      const scheduledTime = new Date(Date.now() + delay);

      await persistentQueue.enqueue(bot.id, validatedMessage, scheduledTime, {
        triggerMessageId: triggerMessage.id,
        responseType,
        priority: responseType === "mention" ? 10 : 0,
      });

      rateLimiter.consumeTwitchToken(bot.id);

      this.emit("responseQueued", {
        botId: bot.id,
        message: validatedMessage,
        delay,
        responseType,
      });

    } catch (error) {
      if ((error as Error).message.includes("Circuit breaker")) {
        console.log(`[ResponseOrchestrator] Circuit breaker open for ${bot.name}, skipping`);
        return;
      }
      console.error(`[ResponseOrchestrator] Error queueing response for ${bot.name}:`, error);
    }
  }

  private async processQueue(): Promise<void> {
    if (this.processingQueue) return;
    this.processingQueue = true;

    try {
      const now = Date.now();
      const settings = await cachedStorage.getSettings();

      const entries = Array.from(this.pendingResponses.entries());
      for (const [responseId, pending] of entries) {
        if (pending.scheduledTime <= now) {
          if (!messageTimingEngine.isRateLimited(pending.botId, settings)) {
            const success = await twitchManager.sendMessage(pending.botId, pending.message);
            
            if (success) {
              messageTimingEngine.recordMessage(pending.botId);
              this.emit("responseSent", {
                botId: pending.botId,
                message: pending.message,
              });
            }
          }
          
          this.pendingResponses.delete(responseId);
        }
      }
    } catch (error) {
      console.error("[ResponseOrchestrator] Error processing queue:", error);
    } finally {
      this.processingQueue = false;
    }
  }

  async sendManualMessage(botId: string, message: string, skipValidation: boolean = false): Promise<{ success: boolean; reason?: string }> {
    const settings = await cachedStorage.getSettings();
    
    if (messageTimingEngine.isRateLimited(botId, settings)) {
      console.log(`[ResponseOrchestrator] Bot ${botId} is rate limited`);
      return { success: false, reason: "Rate limited" };
    }

    let messageToSend = messageValidator.cleanMessage(message);
    
    if (!skipValidation) {
      const bot = await cachedStorage.getBot(botId);
      const validation = messageValidator.validate(messageToSend, bot?.name);
      
      if (!validation.isValid) {
        console.log(`[ResponseOrchestrator] Manual message rejected: ${validation.reason}`);
        return { success: false, reason: validation.reason };
      }
    }

    const success = await twitchManager.sendMessage(botId, messageToSend);
    
    if (success) {
      messageTimingEngine.recordMessage(botId);
    }

    return { success };
  }

  getValidatorStats() {
    return messageValidator.getStats();
  }

  async connectBot(botId: string): Promise<boolean> {
    const bot = await cachedStorage.getBot(botId);
    if (!bot) return false;
    return twitchManager.connectBot(bot);
  }

  async disconnectBot(botId: string): Promise<void> {
    await twitchManager.disconnectBot(botId);
  }

  async joinChannel(channel: string): Promise<void> {
    await twitchManager.joinChannel(channel);
  }

  async leaveChannel(channel: string): Promise<void> {
    await twitchManager.leaveChannel(channel);
  }

  getStatus(): { isRunning: boolean; connectedBots: string[]; targetChannel: string } {
    return {
      isRunning: this.isRunning,
      connectedBots: twitchManager.getConnectedBots(),
      targetChannel: twitchManager.getTargetChannel(),
    };
  }

  getPendingResponseCount(): number {
    return this.pendingResponses.size;
  }
}

export const responseOrchestrator = new ResponseOrchestrator();
