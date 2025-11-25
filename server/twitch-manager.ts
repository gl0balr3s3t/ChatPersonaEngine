import * as tmi from "tmi.js";
import { storage } from "./storage";
import { Bot, ChatMessage, Settings } from "@shared/schema";
import { EventEmitter } from "events";

interface BotConnection {
  client: tmi.Client;
  bot: Bot;
  isConnected: boolean;
}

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

  async connectBot(bot: Bot): Promise<boolean> {
    if (!bot.oauthToken) {
      console.log(`[TwitchManager] Bot ${bot.name} has no OAuth token`);
      return false;
    }

    if (this.connections.has(bot.id)) {
      await this.disconnectBot(bot.id);
    }

    try {
      const client = new tmi.Client({
        options: { debug: this.settings?.debugMode || false },
        identity: {
          username: bot.username,
          password: bot.oauthToken.startsWith("oauth:") ? bot.oauthToken : `oauth:${bot.oauthToken}`,
        },
        channels: this.targetChannel ? [this.targetChannel] : [],
      });

      client.on("message", async (channel, tags, message, self) => {
        if (self) return;
        
        const chatMessage = await this.handleIncomingMessage(channel, tags, message);
        this.emit("message", chatMessage);
      });

      client.on("connected", () => {
        console.log(`[TwitchManager] Bot ${bot.name} connected`);
        this.updateBotStatus(bot.id, "online");
      });

      client.on("disconnected", (reason) => {
        console.log(`[TwitchManager] Bot ${bot.name} disconnected: ${reason}`);
        this.updateBotStatus(bot.id, "offline");
      });

      await client.connect();

      this.connections.set(bot.id, {
        client,
        bot,
        isConnected: true,
      });

      await storage.updateBot(bot.id, { status: "online" });
      return true;
    } catch (error) {
      console.error(`[TwitchManager] Failed to connect bot ${bot.name}:`, error);
      await storage.updateBot(bot.id, { status: "error" });
      return false;
    }
  }

  async disconnectBot(botId: string): Promise<void> {
    const connection = this.connections.get(botId);
    if (connection) {
      try {
        await connection.client.disconnect();
      } catch (error) {
        console.error(`[TwitchManager] Error disconnecting bot ${botId}:`, error);
      }
      this.connections.delete(botId);
      await storage.updateBot(botId, { status: "offline" });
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

      await storage.incrementBotMessageCount(botId);
      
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
    
    await storage.createOrUpdateChatter({
      username: tags.username || "anonymous",
      displayName: tags["display-name"] || tags.username || "Anonymous",
      color: tags.color || "#ffffff",
    });

    await storage.incrementChatterInteraction(tags.username || "anonymous");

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

    return chatMessage;
  }

  private async updateBotStatus(botId: string, status: string): Promise<void> {
    const connection = this.connections.get(botId);
    if (connection) {
      connection.isConnected = status === "online";
    }
    await storage.updateBot(botId, { status });
  }

  async joinChannel(channel: string): Promise<void> {
    const cleanChannel = channel.replace("#", "").toLowerCase();
    this.targetChannel = cleanChannel;
    
    await storage.updateSettings({ targetChannel: cleanChannel });
    await storage.updateStreamContext(cleanChannel, {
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
