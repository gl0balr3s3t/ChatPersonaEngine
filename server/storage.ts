import {
  bots, personalities, chatMessages, memories, chatters, streamContext, settings, messageQueue,
  type Bot, type InsertBot, type Personality, type InsertPersonality,
  type ChatMessage, type InsertChatMessage, type Memory, type InsertMemory,
  type Chatter, type InsertChatter, type StreamContext, type InsertStreamContext,
  type Settings, type InsertSettings, type QueuedMessage, type InsertQueuedMessage,
  type User, type InsertUser, users
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, gte, lte, and, sql } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getAllBots(): Promise<Bot[]>;
  getBot(id: string): Promise<Bot | undefined>;
  createBot(bot: InsertBot): Promise<Bot>;
  updateBot(id: string, bot: Partial<InsertBot>): Promise<Bot | undefined>;
  deleteBot(id: string): Promise<void>;
  resetDailyMessageCounts(): Promise<void>;
  incrementBotMessageCount(id: string): Promise<void>;

  getPersonality(botId: string): Promise<Personality | undefined>;
  createPersonality(personality: InsertPersonality): Promise<Personality>;
  updatePersonality(botId: string, personality: Partial<InsertPersonality>): Promise<Personality | undefined>;

  getChatMessages(channel: string, limit?: number): Promise<ChatMessage[]>;
  createChatMessage(message: InsertChatMessage): Promise<ChatMessage>;
  getRecentMessages(channel: string, minutes: number): Promise<ChatMessage[]>;

  getMemories(botId: string, type?: string): Promise<Memory[]>;
  createMemory(memory: InsertMemory): Promise<Memory>;
  deleteExpiredMemories(): Promise<void>;
  getRelevantMemories(botId: string, limit?: number): Promise<Memory[]>;

  getChatter(username: string): Promise<Chatter | undefined>;
  getAllChatters(): Promise<Chatter[]>;
  createOrUpdateChatter(chatter: InsertChatter): Promise<Chatter>;
  incrementChatterInteraction(username: string): Promise<void>;
  addChatterFact(username: string, fact: string): Promise<void>;

  getStreamContext(channel: string): Promise<StreamContext | undefined>;
  updateStreamContext(channel: string, context: Partial<InsertStreamContext>): Promise<StreamContext>;

  getSettings(): Promise<Settings>;
  updateSettings(newSettings: Partial<InsertSettings>): Promise<Settings>;

  getQueuedMessages(): Promise<QueuedMessage[]>;
  createQueuedMessage(message: InsertQueuedMessage): Promise<QueuedMessage>;
  deleteQueuedMessage(id: string): Promise<void>;
  getReadyMessages(): Promise<QueuedMessage[]>;
  updateQueuedMessageStatus(id: string, status: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async getAllBots(): Promise<Bot[]> {
    return db.select().from(bots);
  }

  async getBot(id: string): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.id, id));
    return bot || undefined;
  }

  async createBot(bot: InsertBot): Promise<Bot> {
    const [created] = await db.insert(bots).values(bot).returning();
    return created;
  }

  async updateBot(id: string, bot: Partial<InsertBot>): Promise<Bot | undefined> {
    const [updated] = await db.update(bots).set(bot).where(eq(bots.id, id)).returning();
    return updated || undefined;
  }

  async deleteBot(id: string): Promise<void> {
    await db.delete(bots).where(eq(bots.id, id));
  }

  async resetDailyMessageCounts(): Promise<void> {
    await db.update(bots).set({ messagesSentToday: 0 });
  }

  async incrementBotMessageCount(id: string): Promise<void> {
    await db.update(bots)
      .set({ 
        messagesSentToday: sql`${bots.messagesSentToday} + 1`,
        lastActiveAt: new Date()
      })
      .where(eq(bots.id, id));
  }

  async getPersonality(botId: string): Promise<Personality | undefined> {
    const [personality] = await db.select().from(personalities).where(eq(personalities.botId, botId));
    if (!personality) return undefined;
    
    return {
      ...personality,
      backstory: personality.backstory || "",
      personalityProfile: personality.personalityProfile || "",
      responseStyle: personality.responseStyle || "",
      emotionalRange: personality.emotionalRange || "",
      writingStyle: personality.writingStyle || "casual lowercase, uses abbreviations",
      vocabularyLevel: personality.vocabularyLevel || "everyday casual gamer speak",
      emoteUsage: personality.emoteUsage || "uses Twitch emotes naturally",
      triggers: personality.triggers || [],
      quirks: personality.quirks || [],
      expertise: personality.expertise || [],
    };
  }

  async createPersonality(personality: InsertPersonality): Promise<Personality> {
    const [created] = await db.insert(personalities).values(personality).returning();
    return created;
  }

  async updatePersonality(botId: string, personality: Partial<InsertPersonality>): Promise<Personality | undefined> {
    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(personality)) {
      if (value !== undefined) {
        sanitized[key] = value;
      }
    }
    
    if (Object.keys(sanitized).length === 0) {
      return this.getPersonality(botId);
    }
    
    const [updated] = await db.update(personalities).set(sanitized).where(eq(personalities.botId, botId)).returning();
    return updated || undefined;
  }

  async getChatMessages(channel: string, limit = 100): Promise<ChatMessage[]> {
    return db.select().from(chatMessages)
      .where(eq(chatMessages.channel, channel))
      .orderBy(desc(chatMessages.timestamp))
      .limit(limit);
  }

  async createChatMessage(message: InsertChatMessage): Promise<ChatMessage> {
    const [created] = await db.insert(chatMessages).values(message).returning();
    return created;
  }

  async getRecentMessages(channel: string, minutes: number): Promise<ChatMessage[]> {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    return db.select().from(chatMessages)
      .where(and(
        eq(chatMessages.channel, channel),
        gte(chatMessages.timestamp, cutoff)
      ))
      .orderBy(desc(chatMessages.timestamp));
  }

  async getMemories(botId: string, type?: string): Promise<Memory[]> {
    if (type) {
      return db.select().from(memories)
        .where(and(eq(memories.botId, botId), eq(memories.type, type)))
        .orderBy(desc(memories.createdAt));
    }
    return db.select().from(memories)
      .where(eq(memories.botId, botId))
      .orderBy(desc(memories.createdAt));
  }

  async createMemory(memory: InsertMemory): Promise<Memory> {
    const [created] = await db.insert(memories).values(memory).returning();
    return created;
  }

  async deleteExpiredMemories(): Promise<void> {
    await db.delete(memories).where(
      and(
        sql`${memories.expiresAt} IS NOT NULL`,
        lte(memories.expiresAt, new Date())
      )
    );
  }

  async getRelevantMemories(botId: string, limit = 20): Promise<Memory[]> {
    return db.select().from(memories)
      .where(eq(memories.botId, botId))
      .orderBy(desc(memories.importance), desc(memories.createdAt))
      .limit(limit);
  }

  async getChatter(username: string): Promise<Chatter | undefined> {
    const [chatter] = await db.select().from(chatters).where(eq(chatters.username, username.toLowerCase()));
    return chatter || undefined;
  }

  async getAllChatters(): Promise<Chatter[]> {
    return db.select().from(chatters).orderBy(desc(chatters.interactionCount));
  }

  async createOrUpdateChatter(chatter: InsertChatter): Promise<Chatter> {
    const existing = await this.getChatter(chatter.username);
    if (existing) {
      const [updated] = await db.update(chatters)
        .set({ ...chatter, lastSeenAt: new Date() })
        .where(eq(chatters.username, chatter.username.toLowerCase()))
        .returning();
      return updated;
    }
    const [created] = await db.insert(chatters).values({
      ...chatter,
      username: chatter.username.toLowerCase()
    }).returning();
    return created;
  }

  async incrementChatterInteraction(username: string): Promise<void> {
    await db.update(chatters)
      .set({
        interactionCount: sql`${chatters.interactionCount} + 1`,
        lastSeenAt: new Date()
      })
      .where(eq(chatters.username, username.toLowerCase()));
  }

  async addChatterFact(username: string, fact: string): Promise<void> {
    await db.update(chatters)
      .set({
        facts: sql`array_append(${chatters.facts}, ${fact})`
      })
      .where(eq(chatters.username, username.toLowerCase()));
  }

  async getStreamContext(channel: string): Promise<StreamContext | undefined> {
    const [context] = await db.select().from(streamContext).where(eq(streamContext.channel, channel.toLowerCase()));
    return context || undefined;
  }

  async updateStreamContext(channel: string, context: Partial<InsertStreamContext>): Promise<StreamContext> {
    const existing = await this.getStreamContext(channel);
    if (existing) {
      const [updated] = await db.update(streamContext)
        .set({ ...context, updatedAt: new Date() })
        .where(eq(streamContext.channel, channel.toLowerCase()))
        .returning();
      return updated;
    }
    const [created] = await db.insert(streamContext)
      .values({ ...context, channel: channel.toLowerCase() } as InsertStreamContext)
      .returning();
    return created;
  }

  async getSettings(): Promise<Settings> {
    const [existing] = await db.select().from(settings).where(eq(settings.id, "default"));
    if (existing) return existing;
    const [created] = await db.insert(settings).values({ id: "default" }).returning();
    return created;
  }

  async updateSettings(newSettings: Partial<InsertSettings>): Promise<Settings> {
    await this.getSettings();
    const [updated] = await db.update(settings)
      .set(newSettings)
      .where(eq(settings.id, "default"))
      .returning();
    return updated;
  }

  async getQueuedMessages(): Promise<QueuedMessage[]> {
    return db.select().from(messageQueue)
      .where(eq(messageQueue.status, "pending"))
      .orderBy(messageQueue.scheduledFor);
  }

  async createQueuedMessage(message: InsertQueuedMessage): Promise<QueuedMessage> {
    const [created] = await db.insert(messageQueue).values(message).returning();
    return created;
  }

  async deleteQueuedMessage(id: string): Promise<void> {
    await db.delete(messageQueue).where(eq(messageQueue.id, id));
  }

  async getReadyMessages(): Promise<QueuedMessage[]> {
    return db.select().from(messageQueue)
      .where(and(
        eq(messageQueue.status, "pending"),
        lte(messageQueue.scheduledFor, new Date())
      ))
      .orderBy(messageQueue.scheduledFor);
  }

  async updateQueuedMessageStatus(id: string, status: string): Promise<void> {
    await db.update(messageQueue).set({ status }).where(eq(messageQueue.id, id));
  }
}

export const storage = new DatabaseStorage();
