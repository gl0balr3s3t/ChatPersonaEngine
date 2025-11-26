import { storage } from "./storage";
import { cache } from "./cache";
import { Bot, Personality, Settings, ChatMessage, Chatter, StreamContext, InsertBot, InsertPersonality, InsertSettings, InsertChatter, InsertStreamContext } from "@shared/schema";

export class CachedStorage {
  async getSettings(): Promise<Settings> {
    const cached = cache.getSettings();
    if (cached) return cached;

    const settings = await storage.getSettings();
    cache.setSettings(settings);
    return settings;
  }

  async updateSettings(newSettings: Partial<InsertSettings>): Promise<Settings> {
    const updated = await storage.updateSettings(newSettings);
    cache.setSettings(updated);
    return updated;
  }

  async getAllBots(): Promise<Bot[]> {
    const cached = cache.getAllBots();
    if (cached) return cached;

    const bots = await storage.getAllBots();
    cache.setAllBots(bots);
    return bots;
  }

  async getBot(id: string): Promise<Bot | undefined> {
    const cached = cache.getBot(id);
    if (cached) return cached;

    const bot = await storage.getBot(id);
    if (bot) cache.setBot(bot);
    return bot;
  }

  async createBot(bot: InsertBot): Promise<Bot> {
    const created = await storage.createBot(bot);
    cache.invalidateAllBots();
    return created;
  }

  async updateBot(id: string, bot: Partial<InsertBot>): Promise<Bot | undefined> {
    const updated = await storage.updateBot(id, bot);
    if (updated) {
      cache.setBot(updated);
      cache.invalidateAllBots();
    }
    return updated;
  }

  async deleteBot(id: string): Promise<void> {
    await storage.deleteBot(id);
    cache.invalidateBot(id);
    cache.invalidatePersonality(id);
  }

  async getPersonality(botId: string): Promise<Personality | undefined> {
    const cached = cache.getPersonality(botId);
    if (cached) return cached;

    const personality = await storage.getPersonality(botId);
    if (personality) cache.setPersonality(botId, personality);
    return personality;
  }

  async createPersonality(personality: InsertPersonality): Promise<Personality> {
    const created = await storage.createPersonality(personality);
    cache.setPersonality(created.botId, created);
    return created;
  }

  async updatePersonality(botId: string, personality: Partial<InsertPersonality>): Promise<Personality | undefined> {
    const updated = await storage.updatePersonality(botId, personality);
    if (updated) cache.setPersonality(botId, updated);
    return updated;
  }

  async getRecentMessages(channel: string, minutes: number): Promise<ChatMessage[]> {
    const cached = cache.getRecentMessages(channel, minutes);
    if (cached) return cached;

    const messages = await storage.getRecentMessages(channel, minutes);
    cache.setRecentMessages(channel, minutes, messages);
    return messages;
  }

  async getChatter(username: string): Promise<Chatter | undefined> {
    const cached = cache.getChatter(username);
    if (cached) return cached;

    const chatter = await storage.getChatter(username);
    if (chatter) cache.setChatter(chatter);
    return chatter;
  }

  async getAllChatters(): Promise<Chatter[]> {
    const cached = cache.getAllChatters();
    if (cached) return cached;

    const chatters = await storage.getAllChatters();
    cache.setAllChatters(chatters);
    return chatters;
  }

  async createOrUpdateChatter(chatter: InsertChatter): Promise<Chatter> {
    const result = await storage.createOrUpdateChatter(chatter);
    cache.setChatter(result);
    return result;
  }

  async incrementChatterInteraction(username: string): Promise<void> {
    await storage.incrementChatterInteraction(username);
    cache.invalidateChatter(username);
  }

  async addChatterFact(username: string, fact: string): Promise<void> {
    await storage.addChatterFact(username, fact);
    cache.invalidateChatter(username);
  }

  async getStreamContext(channel: string): Promise<StreamContext | undefined> {
    const cached = cache.getStreamContext(channel);
    if (cached) return cached;

    const context = await storage.getStreamContext(channel);
    if (context) cache.setStreamContext(context);
    return context;
  }

  async updateStreamContext(channel: string, context: Partial<InsertStreamContext>): Promise<StreamContext> {
    const updated = await storage.updateStreamContext(channel, context);
    cache.setStreamContext(updated);
    return updated;
  }

  getCacheStats() {
    return cache.getStats();
  }

  invalidateAll(): void {
    cache.clearAll();
  }

  onNewMessage(channel: string): void {
    cache.invalidateRecentMessages(channel);
  }
}

export const cachedStorage = new CachedStorage();
