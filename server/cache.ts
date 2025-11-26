import { Bot, Personality, Settings, ChatMessage, Chatter, StreamContext } from "@shared/schema";
import { EventEmitter } from "events";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

interface CacheConfig {
  defaultTTL: number;
  settingsTTL: number;
  botsTTL: number;
  personalityTTL: number;
  messagesTTL: number;
  chattersTTL: number;
  streamContextTTL: number;
  embeddingQueryTTL: number;
}

const DEFAULT_CONFIG: CacheConfig = {
  defaultTTL: 60000,
  settingsTTL: 30000,
  botsTTL: 60000,
  personalityTTL: 120000,
  messagesTTL: 5000,
  chattersTTL: 60000,
  streamContextTTL: 30000,
  embeddingQueryTTL: 300000,
};

class CacheService extends EventEmitter {
  private config: CacheConfig;
  
  private settings: CacheEntry<Settings> | null = null;
  private bots: CacheEntry<Bot[]> | null = null;
  private botsById: Map<string, CacheEntry<Bot>> = new Map();
  private personalities: Map<string, CacheEntry<Personality>> = new Map();
  private recentMessages: Map<string, CacheEntry<ChatMessage[]>> = new Map();
  private chatters: Map<string, CacheEntry<Chatter>> = new Map();
  private allChatters: CacheEntry<Chatter[]> | null = null;
  private streamContexts: Map<string, CacheEntry<StreamContext>> = new Map();
  private embeddingQueries: Map<string, CacheEntry<number[]>> = new Map();
  
  private hitCount = 0;
  private missCount = 0;

  constructor(config: Partial<CacheConfig> = {}) {
    super();
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  private isValid<T>(entry: CacheEntry<T> | null | undefined): entry is CacheEntry<T> {
    if (!entry) return false;
    return Date.now() - entry.timestamp < entry.ttl;
  }

  private recordHit() {
    this.hitCount++;
  }

  private recordMiss() {
    this.missCount++;
  }

  getSettings(): Settings | null {
    if (this.isValid(this.settings)) {
      this.recordHit();
      return this.settings.data;
    }
    this.recordMiss();
    return null;
  }

  setSettings(settings: Settings): void {
    this.settings = {
      data: settings,
      timestamp: Date.now(),
      ttl: this.config.settingsTTL,
    };
    this.emit("settingsUpdated", settings);
  }

  invalidateSettings(): void {
    this.settings = null;
    this.emit("settingsInvalidated");
  }

  getAllBots(): Bot[] | null {
    if (this.isValid(this.bots)) {
      this.recordHit();
      return this.bots.data;
    }
    this.recordMiss();
    return null;
  }

  setAllBots(bots: Bot[]): void {
    this.bots = {
      data: bots,
      timestamp: Date.now(),
      ttl: this.config.botsTTL,
    };
    for (const bot of bots) {
      this.botsById.set(bot.id, {
        data: bot,
        timestamp: Date.now(),
        ttl: this.config.botsTTL,
      });
    }
  }

  getBot(id: string): Bot | null {
    const entry = this.botsById.get(id);
    if (this.isValid(entry)) {
      this.recordHit();
      return entry.data;
    }
    this.recordMiss();
    return null;
  }

  setBot(bot: Bot): void {
    this.botsById.set(bot.id, {
      data: bot,
      timestamp: Date.now(),
      ttl: this.config.botsTTL,
    });
    this.bots = null;
  }

  invalidateBot(id: string): void {
    this.botsById.delete(id);
    this.bots = null;
    this.emit("botInvalidated", id);
  }

  invalidateAllBots(): void {
    this.botsById.clear();
    this.bots = null;
    this.emit("allBotsInvalidated");
  }

  getPersonality(botId: string): Personality | null {
    const entry = this.personalities.get(botId);
    if (this.isValid(entry)) {
      this.recordHit();
      return entry.data;
    }
    this.recordMiss();
    return null;
  }

  setPersonality(botId: string, personality: Personality): void {
    this.personalities.set(botId, {
      data: personality,
      timestamp: Date.now(),
      ttl: this.config.personalityTTL,
    });
  }

  invalidatePersonality(botId: string): void {
    this.personalities.delete(botId);
    this.emit("personalityInvalidated", botId);
  }

  getRecentMessages(channel: string, minutes: number): ChatMessage[] | null {
    const key = `${channel}:${minutes}`;
    const entry = this.recentMessages.get(key);
    if (this.isValid(entry)) {
      this.recordHit();
      return entry.data;
    }
    this.recordMiss();
    return null;
  }

  setRecentMessages(channel: string, minutes: number, messages: ChatMessage[]): void {
    const key = `${channel}:${minutes}`;
    this.recentMessages.set(key, {
      data: messages,
      timestamp: Date.now(),
      ttl: this.config.messagesTTL,
    });
  }

  invalidateRecentMessages(channel?: string): void {
    if (channel) {
      const keysToDelete = Array.from(this.recentMessages.keys()).filter(
        key => key.startsWith(`${channel}:`)
      );
      keysToDelete.forEach(key => this.recentMessages.delete(key));
    } else {
      this.recentMessages.clear();
    }
  }

  getChatter(username: string): Chatter | null {
    const entry = this.chatters.get(username.toLowerCase());
    if (this.isValid(entry)) {
      this.recordHit();
      return entry.data;
    }
    this.recordMiss();
    return null;
  }

  setChatter(chatter: Chatter): void {
    this.chatters.set(chatter.username.toLowerCase(), {
      data: chatter,
      timestamp: Date.now(),
      ttl: this.config.chattersTTL,
    });
    this.allChatters = null;
  }

  getAllChatters(): Chatter[] | null {
    if (this.isValid(this.allChatters)) {
      this.recordHit();
      return this.allChatters.data;
    }
    this.recordMiss();
    return null;
  }

  setAllChatters(chatters: Chatter[]): void {
    this.allChatters = {
      data: chatters,
      timestamp: Date.now(),
      ttl: this.config.chattersTTL,
    };
    for (const chatter of chatters) {
      this.chatters.set(chatter.username.toLowerCase(), {
        data: chatter,
        timestamp: Date.now(),
        ttl: this.config.chattersTTL,
      });
    }
  }

  invalidateChatter(username: string): void {
    this.chatters.delete(username.toLowerCase());
    this.allChatters = null;
  }

  getStreamContext(channel: string): StreamContext | null {
    const entry = this.streamContexts.get(channel.toLowerCase());
    if (this.isValid(entry)) {
      this.recordHit();
      return entry.data;
    }
    this.recordMiss();
    return null;
  }

  setStreamContext(context: StreamContext): void {
    this.streamContexts.set(context.channel.toLowerCase(), {
      data: context,
      timestamp: Date.now(),
      ttl: this.config.streamContextTTL,
    });
  }

  invalidateStreamContext(channel: string): void {
    this.streamContexts.delete(channel.toLowerCase());
  }

  getEmbeddingQuery(query: string): number[] | null {
    const key = query.toLowerCase().trim();
    const entry = this.embeddingQueries.get(key);
    if (this.isValid(entry)) {
      this.recordHit();
      return entry.data;
    }
    this.recordMiss();
    return null;
  }

  setEmbeddingQuery(query: string, embedding: number[]): void {
    const key = query.toLowerCase().trim();
    this.embeddingQueries.set(key, {
      data: embedding,
      timestamp: Date.now(),
      ttl: this.config.embeddingQueryTTL,
    });
  }

  getStats(): {
    hitRate: number;
    hits: number;
    misses: number;
    cacheSize: {
      bots: number;
      personalities: number;
      messages: number;
      chatters: number;
      streamContexts: number;
      embeddings: number;
    };
  } {
    const total = this.hitCount + this.missCount;
    return {
      hitRate: total > 0 ? this.hitCount / total : 0,
      hits: this.hitCount,
      misses: this.missCount,
      cacheSize: {
        bots: this.botsById.size,
        personalities: this.personalities.size,
        messages: this.recentMessages.size,
        chatters: this.chatters.size,
        streamContexts: this.streamContexts.size,
        embeddings: this.embeddingQueries.size,
      },
    };
  }

  resetStats(): void {
    this.hitCount = 0;
    this.missCount = 0;
  }

  clearAll(): void {
    this.settings = null;
    this.bots = null;
    this.botsById.clear();
    this.personalities.clear();
    this.recentMessages.clear();
    this.chatters.clear();
    this.allChatters = null;
    this.streamContexts.clear();
    this.embeddingQueries.clear();
    this.resetStats();
    this.emit("cacheCleared");
  }

  prune(): number {
    let pruned = 0;
    const now = Date.now();

    const pruneMap = <T>(map: Map<string, CacheEntry<T>>): number => {
      let count = 0;
      const keysToDelete: string[] = [];
      map.forEach((entry, key) => {
        if (now - entry.timestamp >= entry.ttl) {
          keysToDelete.push(key);
        }
      });
      keysToDelete.forEach(key => {
        map.delete(key);
        count++;
      });
      return count;
    };

    pruned += pruneMap(this.botsById);
    pruned += pruneMap(this.personalities);
    pruned += pruneMap(this.recentMessages);
    pruned += pruneMap(this.chatters);
    pruned += pruneMap(this.streamContexts);
    pruned += pruneMap(this.embeddingQueries);

    return pruned;
  }
}

export const cache = new CacheService();

setInterval(() => cache.prune(), 60000);
