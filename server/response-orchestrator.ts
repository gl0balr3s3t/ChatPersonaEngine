import { twitchManager } from "./twitch-manager";
import { aiEngine } from "./ai-engine";
import { messageTimingEngine } from "./message-timing";
import { storage } from "./storage";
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

    await twitchManager.initialize();

    twitchManager.on("message", async (message: ChatMessage) => {
      await this.handleIncomingMessage(message);
    });

    this.queueInterval = setInterval(() => this.processQueue(), 1000);
    
    console.log("[ResponseOrchestrator] Started");
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    
    if (this.queueInterval) {
      clearInterval(this.queueInterval);
      this.queueInterval = null;
    }

    await twitchManager.disconnectAll();
    console.log("[ResponseOrchestrator] Stopped");
  }

  private async handleIncomingMessage(message: ChatMessage): Promise<void> {
    const settings = await storage.getSettings();
    
    if (!settings.autoRespond) return;

    messageTimingEngine.recordActivity();

    const bots = await storage.getAllBots();
    const enabledBots = bots.filter(b => b.isEnabled && b.status === "online");

    if (enabledBots.length === 0) return;

    const recentMessages = await storage.getRecentMessages(message.channel, settings.shortTermMinutes);

    for (const bot of enabledBots) {
      if (messageTimingEngine.isRateLimited(bot.id, settings)) {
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
    try {
      const personality = await storage.getPersonality(bot.id);
      const memories = await storage.getRelevantMemories(bot.id, 15);
      
      const mentionedUsernames = recentMessages
        .filter(m => !m.isBot)
        .map(m => m.username);
      const uniqueUsernames = Array.from(new Set(mentionedUsernames)).slice(0, 5);
      const chatters = await Promise.all(
        uniqueUsernames.map(u => storage.getChatter(u))
      );
      const relevantChatters = chatters.filter(c => c !== undefined) as NonNullable<typeof chatters[0]>[];

      const streamContext = await storage.getStreamContext(triggerMessage.channel);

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

      if (!response.shouldRespond || !response.message) {
        return;
      }

      const delay = await messageTimingEngine.calculateDelay(
        bot.id,
        response.message.length,
        responseType,
        settings
      );

      const scheduledTime = Date.now() + delay;

      const responseId = `${bot.id}-${triggerMessage.id}-${Date.now()}`;
      this.pendingResponses.set(responseId, {
        botId: bot.id,
        message: response.message,
        scheduledTime,
        triggerMessageId: triggerMessage.id,
      });

      this.emit("responseQueued", {
        botId: bot.id,
        message: response.message,
        delay,
        responseType,
      });

    } catch (error) {
      console.error(`[ResponseOrchestrator] Error queueing response for ${bot.name}:`, error);
    }
  }

  private async processQueue(): Promise<void> {
    if (this.processingQueue) return;
    this.processingQueue = true;

    try {
      const now = Date.now();
      const settings = await storage.getSettings();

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

  async sendManualMessage(botId: string, message: string): Promise<boolean> {
    const settings = await storage.getSettings();
    
    if (messageTimingEngine.isRateLimited(botId, settings)) {
      console.log(`[ResponseOrchestrator] Bot ${botId} is rate limited`);
      return false;
    }

    const success = await twitchManager.sendMessage(botId, message);
    
    if (success) {
      messageTimingEngine.recordMessage(botId);
    }

    return success;
  }

  async connectBot(botId: string): Promise<boolean> {
    const bot = await storage.getBot(botId);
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
