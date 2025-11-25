import { storage } from "./storage";
import { Settings } from "@shared/schema";

interface TimingContext {
  lastMessageTime: Map<string, number>;
  messageRates: Map<string, number[]>;
  conversationActivity: number;
}

export class MessageTimingEngine {
  private context: TimingContext = {
    lastMessageTime: new Map(),
    messageRates: new Map(),
    conversationActivity: 0,
  };

  private activityDecayInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.activityDecayInterval = setInterval(() => {
      this.context.conversationActivity = Math.max(0, this.context.conversationActivity - 0.1);
    }, 5000);
  }

  async calculateDelay(
    botId: string,
    messageLength: number,
    responseType: string,
    settings: Settings
  ): Promise<number> {
    const baseDelay = this.getBaseDelay(settings, responseType);
    
    const typingDelay = this.calculateTypingDelay(messageLength);
    
    const activityModifier = this.getActivityModifier();
    
    const humanVariance = this.addHumanVariance();
    
    const antiFloodDelay = await this.getAntiFloodDelay(botId, settings);
    
    const totalDelay = (baseDelay + typingDelay) * activityModifier * humanVariance + antiFloodDelay;
    
    return Math.max(settings.minResponseDelay * 1000, Math.min(settings.maxResponseDelay * 1000, totalDelay));
  }

  private getBaseDelay(settings: Settings, responseType: string): number {
    const baseRange = settings.maxResponseDelay - settings.minResponseDelay;
    const baseMs = settings.minResponseDelay * 1000;

    switch (responseType) {
      case "mention":
        return baseMs + (baseRange * 0.2 * 1000);
      case "question":
        return baseMs + (baseRange * 0.4 * 1000);
      case "inter-bot":
        return baseMs + (baseRange * 0.5 * 1000);
      case "random":
        return baseMs + (baseRange * 0.8 * 1000);
      default:
        return baseMs + (baseRange * 0.5 * 1000);
    }
  }

  private calculateTypingDelay(messageLength: number): number {
    const avgTypingSpeed = 40 + Math.random() * 30;
    const wordsPerMessage = messageLength / 5;
    const typingTime = (wordsPerMessage / avgTypingSpeed) * 60 * 1000;
    
    const thinkingTime = 500 + Math.random() * 2000;
    
    return typingTime + thinkingTime;
  }

  private getActivityModifier(): number {
    if (this.context.conversationActivity > 0.8) {
      return 0.5;
    } else if (this.context.conversationActivity > 0.5) {
      return 0.7;
    } else if (this.context.conversationActivity > 0.2) {
      return 1.0;
    }
    return 1.3;
  }

  private addHumanVariance(): number {
    const variance = 0.7 + Math.random() * 0.6;
    
    if (Math.random() < 0.1) {
      return variance * (1.5 + Math.random() * 0.5);
    }
    
    return variance;
  }

  private async getAntiFloodDelay(botId: string, settings: Settings): Promise<number> {
    const lastTime = this.context.lastMessageTime.get(botId) || 0;
    const timeSinceLastMessage = Date.now() - lastTime;
    const minSpacing = settings.messageSpacing * 1000;

    if (timeSinceLastMessage < minSpacing) {
      return minSpacing - timeSinceLastMessage + (Math.random() * 3000);
    }

    return 0;
  }

  recordMessage(botId: string): void {
    const now = Date.now();
    this.context.lastMessageTime.set(botId, now);
    
    const rates = this.context.messageRates.get(botId) || [];
    rates.push(now);
    
    const oneMinuteAgo = now - 60000;
    const recentRates = rates.filter(t => t > oneMinuteAgo);
    this.context.messageRates.set(botId, recentRates);
  }

  recordActivity(): void {
    this.context.conversationActivity = Math.min(1, this.context.conversationActivity + 0.2);
  }

  isRateLimited(botId: string, settings: Settings): boolean {
    const rates = this.context.messageRates.get(botId) || [];
    const oneMinuteAgo = Date.now() - 60000;
    const recentMessages = rates.filter(t => t > oneMinuteAgo);
    
    return recentMessages.length >= settings.maxMessagesPerMinute;
  }

  getNextAvailableTime(botId: string, settings: Settings): number {
    const lastTime = this.context.lastMessageTime.get(botId) || 0;
    const minSpacing = settings.messageSpacing * 1000;
    return lastTime + minSpacing;
  }

  destroy(): void {
    if (this.activityDecayInterval) {
      clearInterval(this.activityDecayInterval);
    }
  }
}

export const messageTimingEngine = new MessageTimingEngine();
