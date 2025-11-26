import * as tmi from "tmi.js";
import { storage } from "./storage";
import { cachedStorage } from "./cached-storage";
import { cache } from "./cache";
import { Bot, ChatMessage, Settings } from "@shared/schema";
import { EventEmitter } from "events";

interface BotConnection {
  client: tmi.Client;
  bot: Bot;
  isConnected: boolean;
  reconnectAttempts: number;
  reconnectTimeout: NodeJS.Timeout | null;
  lastError: string | null;
}

const MAX_RECONNECT_ATTEMPTS = 10;
const BASE_RECONNECT_DELAY = 1000;
const MAX_RECONNECT_DELAY = 60000;

export class TwitchManager extends EventEmitter {
  private connections: Map<string, BotConnection> = new Map();
  private targetChannel: string = "";
  private messageBuffer: ChatMessage[] = [];
  private settings: Settings | null = null;

  constructor() {
    super();
  }

  async initialize() {
    this.settings = await storage.getSettings();
    this.targetChannel = this.settings.targetChannel;
    
    const allBots = await storage.getAllBots();
    for (const bot of allBots) {
      if (bot.isEnabled && bot.oauthToken) {
        await this.connectBot(bot);
      }
    }
  }

  private calculateReconnectDelay(attempts: number): number {
    const delay = Math.min(BASE_RECONNECT_DELAY * Math.pow(2, attempts), MAX_RECONNECT_DELAY);
    const jitter = Math.random() * 0.3 * delay;
    return delay + jitter;
  }

  private async scheduleReconnect(botId: string): Promise<void> {
    const connection = this.connections.get(botId);
    if (!connection) return;

    if (connection.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      console.log(`[TwitchManager] Bot ${connection.bot.name} max reconnect attempts reached`);
      await cachedStorage.updateBot(botId, { status: "error" });
      this.emit("botReconnectFailed", { botId, attempts: connection.reconnectAttempts });
      return;
    }

    const delay = this.calculateReconnectDelay(connection.reconnectAttempts);
    console.log(`[TwitchManager] Scheduling reconnect for ${connection.bot.name} in ${Math.round(delay / 1000)}s (attempt ${connection.reconnectAttempts + 1}/${MAX_RECONNECT_ATTEMPTS})`);

    connection.reconnectTimeout = setTimeout(async () => {
      connection.reconnectAttempts++;
      const bot = await storage.getBot(botId);
      if (bot && bot.isEnabled) {
        await this.connectBot(bot, true);
      }
    }, delay);
  }

  async connectBot(bot: Bot, isReconnect: boolean = false): Promise<boolean> {
    if (!bot.oauthToken) {
      console.log(`[TwitchManager] Bot ${bot.name} has no OAuth token`);
      return false;
    }

    const existingConnection = this.connections.get(bot.id);
    if (existingConnection) {
      if (existingConnection.reconnectTimeout) {
        clearTimeout(existingConnection.reconnectTimeout);
      }
      if (!isReconnect) {
        await this.disconnectBot(bot.id);
      }
    }

    try {
      const client = new tmi.Client({
        options: { debug: this.settings?.debugMode || false },
        identity: {
          username: bot.username,
          password: bot.oauthToken.startsWith("oauth:") ? bot.oauthToken : `oauth:${bot.oauthToken}`,
        },
        channels: this.targetChannel ? [this.targetChannel] : [],
        connection: {
          reconnect: false,
          secure: true,
        },
      });

      client.on("message", async (channel, tags, message, self) => {
        if (self) return;
        
        const chatMessage = await this.handleIncomingMessage(channel, tags, message);
        this.emit("message", chatMessage);
      });

      client.on("connected", () => {
        console.log(`[TwitchManager] Bot ${bot.name} connected`);
        const conn = this.connections.get(bot.id);
        if (conn) {
          conn.isConnected = true;
          conn.reconnectAttempts = 0;
          conn.lastError = null;
        }
        this.updateBotStatus(bot.id, "online");
      });

      client.on("disconnected", (reason) => {
        console.log(`[TwitchManager] Bot ${bot.name} disconnected: ${reason}`);
        const conn = this.connections.get(bot.id);
        if (conn) {
          conn.isConnected = false;
          conn.lastError = reason;
        }
        this.updateBotStatus(bot.id, "offline");
        
        if (bot.isEnabled) {
          this.scheduleReconnect(bot.id);
        }
      });

      await client.connect();

      this.connections.set(bot.id, {
        client,
        bot,
        isConnected: true,
        reconnectAttempts: isReconnect ? (existingConnection?.reconnectAttempts || 0) : 0,
        reconnectTimeout: null,
        lastError: null,
      });

      await cachedStorage.updateBot(bot.id, { status: "online" });
      return true;
    } catch (error: any) {
      console.error(`[TwitchManager] Failed to connect bot ${bot.name}:`, error);
      
      const connection = this.connections.get(bot.id);
      if (connection) {
        connection.lastError = error.message || "Connection failed";
      } else {
        this.connections.set(bot.id, {
          client: null as any,
          bot,
          isConnected: false,
          reconnectAttempts: isReconnect ? 1 : 0,
          reconnectTimeout: null,
          lastError: error.message || "Connection failed",
        });
      }
      
      await cachedStorage.updateBot(bot.id, { status: "error" });
      
      if (bot.isEnabled && isReconnect) {
        this.scheduleReconnect(bot.id);
      }
      
      return false;
    }
  }

  async disconnectBot(botId: string): Promise<void> {
    const connection = this.connections.get(botId);
    if (connection) {
      if (connection.reconnectTimeout) {
        clearTimeout(connection.reconnectTimeout);
      }
      try {
        if (connection.client) {
          await connection.client.disconnect();
        }
      } catch (error) {
        console.error(`[TwitchManager] Error disconnecting bot ${botId}:`, error);
      }
      this.connections.delete(botId);
      await cachedStorage.updateBot(botId, { status: "offline" });
    }
  }

  async disconnectAll(): Promise<void> {
    const botIds = Array.from(this.connections.keys());
    for (const botId of botIds) {
      await this.disconnectBot(botId);
    }
  }

  async sendMessage(botId: string, message: string): Promise<boolean> {
    const connection = this.connections.get(botId);
    if (!connection || !connection.isConnected || !this.targetChannel) {
      console.log(`[TwitchManager] Cannot send message: bot ${botId} not connected or no channel`);
      return false;
    }

    try {
      await connection.client.say(this.targetChannel, message);
      
      await storage.createChatMessage({
        username: connection.bot.username,
        displayName: connection.bot.name,
        message,
        color: connection.bot.color,
        isBot: true,
        botId,
        channel: this.targetChannel,
        timestamp: new Date(),
      });

      cache.invalidateRecentMessages(this.targetChannel);
      await storage.incrementBotMessageCount(botId);
      cache.invalidateBot(botId);
      
      this.emit("botMessage", {
        botId,
        message,
        channel: this.targetChannel,
      });

      return true;
    } catch (error) {
      console.error(`[TwitchManager] Failed to send message for bot ${botId}:`, error);
      return false;
    }
  }

  private async handleIncomingMessage(
    channel: string,
    tags: tmi.ChatUserstate,
    message: string
  ): Promise<ChatMessage> {
    const cleanChannel = channel.replace("#", "");
    
    await cachedStorage.createOrUpdateChatter({
      username: tags.username || "anonymous",
      displayName: tags["display-name"] || tags.username || "Anonymous",
      color: tags.color || "#ffffff",
    });

    await cachedStorage.incrementChatterInteraction(tags.username || "anonymous");

    const chatMessage = await storage.createChatMessage({
      username: tags.username || "anonymous",
      displayName: tags["display-name"] || tags.username || "Anonymous",
      message,
      color: tags.color || "#ffffff",
      isBot: false,
      botId: null,
      channel: cleanChannel,
      timestamp: new Date(),
    });
    
    cache.invalidateRecentMessages(cleanChannel);

    return chatMessage;
  }

  private async updateBotStatus(botId: string, status: string): Promise<void> {
    const connection = this.connections.get(botId);
    if (connection) {
      connection.isConnected = status === "online";
    }
    await cachedStorage.updateBot(botId, { status });
  }

  async joinChannel(channel: string): Promise<void> {
    const cleanChannel = channel.replace("#", "").toLowerCase();
    this.targetChannel = cleanChannel;
    
    await cachedStorage.updateSettings({ targetChannel: cleanChannel });
    await cachedStorage.updateStreamContext(cleanChannel, {
      channel: cleanChannel,
    });

    const connections = Array.from(this.connections.values());
    for (const connection of connections) {
      if (connection.isConnected) {
        try {
          await connection.client.join(cleanChannel);
        } catch (error) {
          console.error(`[TwitchManager] Error joining channel for bot:`, error);
        }
      }
    }
  }

  async leaveChannel(channel: string): Promise<void> {
    const cleanChannel = channel.replace("#", "").toLowerCase();
    
    const connections = Array.from(this.connections.values());
    for (const connection of connections) {
      if (connection.isConnected) {
        try {
          await connection.client.part(cleanChannel);
        } catch (error) {
          console.error(`[TwitchManager] Error leaving channel for bot:`, error);
        }
      }
    }
  }

  getConnectedBots(): string[] {
    return Array.from(this.connections.entries())
      .filter(([, conn]) => conn.isConnected)
      .map(([id]) => id);
  }

  getBotStatus(botId: string): string {
    const connection = this.connections.get(botId);
    return connection?.isConnected ? "online" : "offline";
  }

  getTargetChannel(): string {
    return this.targetChannel;
  }

  async refreshSettings(): Promise<void> {
    this.settings = await storage.getSettings();
  }
}

export const twitchManager = new TwitchManager();
